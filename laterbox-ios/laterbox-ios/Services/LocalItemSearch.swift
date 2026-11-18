import Foundation
import NaturalLanguage
import Combine
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Shared, entirely local ranking. No generated result can become a library item.
@MainActor
public enum LocalItemSearch {
    private static let embedding = NLEmbedding.wordEmbedding(for: .english)
    private static let sentenceEmbedding = NLEmbedding.sentenceEmbedding(for: .english)
    private static var cache: [String: (Date, String)] = [:]
    private static let noise: Set<String> = ["the", "that", "about", "find", "my", "saved", "something", "a", "an", "for", "me", "show"]

    public static func search(_ query: String, in items: [LBItem], includeDeleted: Bool = false) -> [LBItem] {
        if cache.count > 2000 {
            let liveIDs = Set(items.map(\.id))
            cache = cache.filter { liveIDs.contains($0.key) }
        }
        let eligible = items.filter { includeDeleted || $0.status != "deleted" }
        let q = normalize(query)
        guard !q.isEmpty else { return eligible }
        let terms = q.split(separator: " ").map(String.init).filter { !noise.contains($0) }
        guard !terms.isEmpty else { return [] }
        return eligible.compactMap { item -> (LBItem, Double)? in
            let text: String
            if let entry = cache[item.id], entry.0 == item.updatedAt { text = entry.1 }
            else {
                text = normalize([item.title, item.textContent ?? "", item.noteContent ?? "", item.url ?? "", item.domain ?? "", item.tags.joined(separator: " "), item.category, item.summary, item.formattedContent, (item.attachmentsData.flatMap { try? JSONDecoder().decode([SharedAttachment].self, from: $0) } ?? []).map(\.name).joined(separator: " "), item.collectionName ?? ""].joined(separator: " "))
                cache[item.id] = (item.updatedAt, text)
            }
            let words = Array(Set(text.split(whereSeparator: { !$0.isLetter && !$0.isNumber }).map(String.init))).prefix(400)
            var score = text.contains(q) ? 12.0 : 0
            var hits = 0
            for term in terms {
                if text.contains(term) { score += normalize(item.title).contains(term) ? 5 : 3; hits += 1; continue }
                if term.count >= 4 && words.contains(where: { editDistance(term, $0) <= 1 }) { score += 2; hits += 1; continue }
                if let embedding, embedding.contains(term), words.contains(where: { embedding.contains($0) && embedding.distance(between: term, and: $0) < 0.65 }) { score += 1; hits += 1 }
            }
            // Sentence embeddings capture relationships beyond literal keywords.
            // Restrict the input size to keep local ranking responsive.
            if let sentenceEmbedding, q.count > 2 {
                let semanticText = String([
                    item.title, item.summary, item.noteContent ?? "",
                    item.textContent ?? "", item.tags.joined(separator: " "),
                    item.category, item.collectionName ?? ""
                ].joined(separator: ". ").prefix(900))
                if !semanticText.isEmpty {
                    let distance = sentenceEmbedding.distance(between: query, and: semanticText)
                    if distance.isFinite && distance < 0.9 {
                        score += max(0, 1.0 - distance) * 8
                        hits += 1
                    }
                }
            }
            guard hits > 0 else { return nil }
            return (item, score + Double(hits) / Double(terms.count))
        }.sorted { $0.1 == $1.1 ? $0.0.createdAt > $1.0.createdAt : $0.1 > $1.1 }.map(\.0)
    }

    static func normalize(_ text: String) -> String {
        text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current).lowercased()
    }
    static func editDistance(_ a: String, _ b: String) -> Int {
        guard abs(a.count - b.count) <= 1 else { return 2 }
        let rhs = Array(b)
        var previous = Array(0...rhs.count)
        for (i, character) in a.enumerated() {
            var row = [i + 1]
            for (j, other) in rhs.enumerated() { row.append(min(row[j] + 1, previous[j + 1] + 1, previous[j] + (character == other ? 0 : 1))) }
            previous = row
        }
        return previous.last ?? 0
    }
}

@MainActor
final class LocalSearchController: ObservableObject {
    @Published var results: [LBItem] = []
    @Published var correctedQuery: String? = nil
    @Published var suggestions: [String] = []
    private var task: Task<Void, Never>?
    private var revision = UUID()
    private var lastQuery = ""
    private var lastItems: [LBItem] = []
    private var lastIncludeDeleted = false
    private var settingsObserver: AnyCancellable?

    init() {
        let settings = LaterAIModelManager.shared
        let modelChanges = settings.$isOnDeviceModelEnabled
            .map { _ in () }.dropFirst().eraseToAnyPublisher()
        let accessChanges = SyncCoordinator.shared.$isPro.map { _ in () }.dropFirst().eraseToAnyPublisher()
        settingsObserver = Publishers.MergeMany([modelChanges, accessChanges])
            .sink { [weak self] _ in
                Task { @MainActor [weak self] in
                    guard let self, !self.lastQuery.isEmpty else { return }
                    self.update(self.lastQuery, items: self.lastItems, includeDeleted: self.lastIncludeDeleted)
                }
            }
    }

    func update(_ query: String, items: [LBItem], includeDeleted: Bool = false) {
        task?.cancel()
        lastQuery = query; lastItems = items; lastIncludeDeleted = includeDeleted
        let id = UUID(); revision = id
        correctedQuery = nil
        suggestions = []
        // Immediate local results don't require the system language model.
        results = LocalItemSearch.search(query, in: items, includeDeleted: includeDeleted)
        guard !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        task = Task {
            do {
                try await Task.sleep(for: .milliseconds(350))
                try Task.checkCancellation()
                let interpretation = try await OnDeviceSearchUnderstanding.interpret(query)
                guard !Task.isCancelled, revision == id else { return }
                let corrected = interpretation.terms.trimmingCharacters(in: .whitespacesAndNewlines)
                let normalizedOriginal = LocalItemSearch.normalize(query)
                let normalizedCorrection = LocalItemSearch.normalize(corrected)
                if !corrected.isEmpty && normalizedCorrection != normalizedOriginal {
                    correctedQuery = corrected
                }
                suggestions = interpretation.suggestions.filter {
                    !$0.isEmpty && LocalItemSearch.normalize($0) != normalizedOriginal
                }.prefix(3).map { $0 }
                let primary = Self.refinedResults(
                    SearchInterpretation(terms: corrected, contentType: interpretation.contentType, returnWindow: interpretation.returnWindow),
                    query: query, items: items, includeDeleted: includeDeleted
                )
                // Preserve all original lexical matches and append useful semantic matches.
                let expanded = LocalItemSearch.search(corrected, in: items, includeDeleted: includeDeleted)
                var seen = Set<String>()
                results = (primary + expanded + results).filter { seen.insert($0.id).inserted }
            } catch {
                // Keep local results even when Apple Intelligence is unavailable or fails.
            }
        }
    }

    static func refinedResults(_ interpretation: SearchInterpretation, query: String, items: [LBItem], includeDeleted: Bool = false) -> [LBItem] {
        var filtered = items
        if let type = ItemContentType(rawValue: interpretation.contentType) {
            filtered = filtered.filter { $0.type == type.rawValue }
        }
        switch interpretation.returnWindow {
        case "thisWeek":
            if let week = Calendar.current.dateInterval(of: .weekOfYear, for: Date()) {
                filtered = filtered.filter { $0.returnAt.map { week.contains($0) } ?? false }
            }
        case "today":
            filtered = filtered.filter { $0.returnAt.map { Calendar.current.isDateInToday($0) } ?? false }
        case "upcoming":
            filtered = filtered.filter { $0.returnAt.map { $0 > Date() } ?? false }
        default: break
        }
        let exact = LocalItemSearch.search(query, in: filtered, includeDeleted: includeDeleted)
        let hasFilters = ItemContentType(rawValue: interpretation.contentType) != nil
            || ["thisWeek", "today", "upcoming"].contains(interpretation.returnWindow)
        let terms = interpretation.terms.trimmingCharacters(in: .whitespacesAndNewlines)
        let expanded = LocalItemSearch.search(terms.isEmpty && !hasFilters ? query : terms, in: filtered, includeDeleted: includeDeleted)
        var seen = Set<String>()
        return (exact + expanded).filter { seen.insert($0.id).inserted }
    }

    deinit { task?.cancel() }
}

private struct OnDeviceSearchInterpretation {
    var terms: String
    var contentType: String = ""
    var returnWindow: String = ""
    var suggestions: [String] = []
}

/// Apple Intelligence corrects or expands queries; it never invents result items.
@MainActor
private enum OnDeviceSearchUnderstanding {
    static func interpret(_ query: String) async throws -> OnDeviceSearchInterpretation {
        guard LaterAIModelManager.shared.isOnDeviceModelEnabled else {
            return OnDeviceSearchInterpretation(terms: query)
        }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            guard SystemLanguageModel.default.isAvailable else {
                return OnDeviceSearchInterpretation(terms: query)
            }
            let session = LanguageModelSession(instructions: """
                You rewrite search queries for a private save-for-later library.
                Fix obvious spelling errors while preserving names and intent.
                Return ONLY a JSON object with keys:
                terms (corrected concise search query),
                contentType (one of empty, link, article, video, music, note, document, image, file),
                returnWindow (one of empty, today, thisWeek, upcoming),
                suggestions (array of up to 3 short alternative search phrases).
                Do not answer the question. Do not invent saved items.
                """)
            let response = try await session.respond(to: "Search query: \(query.prefix(240))")
            let content = response.content
            let start = content.firstIndex(of: "{")
            let end = content.lastIndex(of: "}")
            guard let start, let end,
                  let data = String(content[start...end]).data(using: .utf8),
                  let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                return OnDeviceSearchInterpretation(terms: query)
            }
            let terms = (object["terms"] as? String ?? query).trimmingCharacters(in: .whitespacesAndNewlines)
            let types: Set<String> = ["link", "article", "video", "music", "note", "document", "image", "file"]
            let windows: Set<String> = ["today", "thisWeek", "upcoming"]
            let type = object["contentType"] as? String ?? ""
            let window = object["returnWindow"] as? String ?? ""
            return OnDeviceSearchInterpretation(
                terms: String((terms.isEmpty ? query : terms).prefix(240)),
                contentType: types.contains(type) ? type : "",
                returnWindow: windows.contains(window) ? window : "",
                suggestions: (object["suggestions"] as? [String] ?? []).prefix(3).map { String($0.prefix(100)) }
            )
        }
        #endif
        return OnDeviceSearchInterpretation(terms: query)
    }
}
