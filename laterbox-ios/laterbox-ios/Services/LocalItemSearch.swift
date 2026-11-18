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
                if term.count >= 4 && words.contains(where: {
                    editDistance(term, $0) <= (term.count >= 6 ? 2 : 1)
                }) { score += 2.5; hits += 1; continue }
                if let embedding, embedding.contains(term), words.contains(where: { embedding.contains($0) && embedding.distance(between: term, and: $0) < 0.65 }) { score += 1; hits += 1 }
            }
            guard hits > 0 else { return nil }
            return (item, score + Double(hits) / Double(terms.count))
        }.sorted { $0.1 == $1.1 ? $0.0.createdAt > $1.0.createdAt : $0.1 > $1.1 }.map(\.0)
    }

    static func normalize(_ text: String) -> String {
        text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current).lowercased()
    }
    static func editDistance(_ a: String, _ b: String) -> Int {
        guard abs(a.count - b.count) <= 2 else { return 3 }
        let rhs = Array(b)
        var previous = Array(0...rhs.count)
        for (i, character) in a.enumerated() {
            var row = [i + 1]
            for (j, other) in rhs.enumerated() {
                row.append(min(row[j] + 1, previous[j + 1] + 1,
                               previous[j] + (character == other ? 0 : 1)))
            }
            previous = row
        }
        return previous.last ?? 3
    }
}

@MainActor
final class LocalSearchController: ObservableObject {
    @Published var results: [LBItem] = []
    @Published var correctedQuery: String? = nil
    @Published var suggestions: [String] = []
    @Published private(set) var indexedItemCount = 0
    private var task: Task<Void, Never>?
    private var remoteTask: Task<Void, Never>?
    private var revision = UUID()
    private var lastQuery = ""
    private var lastItems: [LBItem] = []
    private var lastIncludeDeleted = false
    private var snapshotSignature = ""
    private var cachedDocuments: [SearchIndexDocument] = []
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
        remoteTask?.cancel()
        lastQuery = query; lastItems = items; lastIncludeDeleted = includeDeleted
        let id = UUID(); revision = id
        correctedQuery = nil
        suggestions = []

        // Keep the UI responsive while the index is updating.
        results = LocalItemSearch.search(query, in: items, includeDeleted: includeDeleted)
        // Snapshots contain no SwiftData objects, so indexing can run off the main actor.
        let signature = items.map {
            "\($0.id):\($0.updatedAt.timeIntervalSinceReferenceDate):\($0.status):\($0.userId ?? "")"
        }.joined(separator: "|")
        if signature != snapshotSignature {
            cachedDocuments = items.filter { $0.status != ItemStatus.deleted.rawValue }
                .map(SearchIndexDocument.init)
            snapshotSignature = signature
        }
        let documents = cachedDocuments
        task = Task {
            let index = PersistentSemanticSearchIndex.shared
            await index.reconcile(documents)
            guard !Task.isCancelled, revision == id else { return }
            indexedItemCount = await index.count
            guard !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }

            let rankedIDs = await index.search(query)
            guard !Task.isCancelled, revision == id else { return }
            let byID = Dictionary(items.filter { includeDeleted || $0.status != ItemStatus.deleted.rawValue }
                .map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
            let semantic = rankedIDs.compactMap { byID[$0] }
            var seen = Set<String>()
            results = (results + semantic).filter { seen.insert($0.id).inserted }


            // Cloud lookup runs independently; network delay must not block
            // on-device spelling suggestions or results.
            if let token = SyncCoordinator.shared.authToken, !token.isEmpty {
                remoteTask = Task { @MainActor in
                    guard let cloudIDs = try? await LaterBoxAPIService.shared.searchIndexedItems(
                        query: query, token: token
                    ), !Task.isCancelled, revision == id else { return }
                    var uniqueIDs = Set<String>()
                    results = (results + cloudIDs.compactMap { byID[$0] })
                        .filter { uniqueIDs.insert($0.id).inserted }
                }
            }

            do {
                try await Task.sleep(for: .milliseconds(350))
                try Task.checkCancellation()
                let interpretation = try await OnDeviceSearchUnderstanding.interpret(query)
                guard !Task.isCancelled, revision == id else { return }
                let corrected = interpretation.terms.trimmingCharacters(in: .whitespacesAndNewlines)
                let original = LocalItemSearch.normalize(query)
                if !corrected.isEmpty && LocalItemSearch.normalize(corrected) != original {
                    correctedQuery = corrected
                }
                var uniqueSuggestions = Set<String>()
                suggestions = interpretation.suggestions
                    .map { String(String.UnicodeScalarView($0.unicodeScalars.filter {
                        !CharacterSet.controlCharacters.contains($0)
                    })) }
                    .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                    .filter { candidate in
                        let normalized = LocalItemSearch.normalize(candidate)
                        return candidate.unicodeScalars.contains(where: { CharacterSet.alphanumerics.contains($0) })
                            && normalized != original
                            && uniqueSuggestions.insert(normalized).inserted
                    }
                    .prefix(3).map { $0 }
                let refined = Self.refinedResults(
                    SearchInterpretation(terms: corrected, contentType: interpretation.contentType, returnWindow: interpretation.returnWindow),
                    query: query, items: items, includeDeleted: includeDeleted
                )
                // Corrected text must be rerun through lexical ranking as well:
                // embedding similarity alone can miss URLs and proper nouns.
                let correctedLexical = LocalItemSearch.search(
                    corrected, in: items, includeDeleted: includeDeleted
                )
                let expandedIDs = await index.search(corrected)
                guard !Task.isCancelled, revision == id else { return }
                let expanded = expandedIDs.compactMap { byID[$0] }
                seen.removeAll()
                results = (correctedLexical + refined + expanded + results)
                    .filter { seen.insert($0.id).inserted }
                if !corrected.isEmpty && corrected != query,
                   let token = SyncCoordinator.shared.authToken, !token.isEmpty {
                    remoteTask?.cancel()
                    remoteTask = Task { @MainActor in
                        guard let cloudIDs = try? await LaterBoxAPIService.shared.searchIndexedItems(
                            query: corrected, token: token
                        ), !Task.isCancelled, revision == id else { return }
                        var uniqueIDs = Set<String>()
                        results = (results + cloudIDs.compactMap { byID[$0] })
                            .filter { uniqueIDs.insert($0.id).inserted }
                    }
                }
            } catch {
                // Local index and lexical matches still work without Foundation Models.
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

    deinit { task?.cancel(); remoteTask?.cancel() }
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


// MARK: - Private, persistent semantic index

/// Immutable snapshots prevent background indexing from accessing SwiftData models.
private struct SearchIndexDocument: Sendable {
    let id: String
    let fingerprint: String
    let passages: [String]

    @MainActor
    init(_ item: LBItem) {
        id = item.id
        let attachments = (item.attachmentsData.flatMap {
            try? JSONDecoder().decode([SharedAttachment].self, from: $0)
        } ?? []).map(\.name).joined(separator: " ")
        let fields = [
            item.title, item.summary, item.metadataDescription ?? "",
            item.siteName ?? "", item.domain ?? "", item.url ?? "",
            item.category, item.collectionName ?? "", item.tags.joined(separator: " "),
            attachments, item.noteContent ?? "", item.textContent ?? "",
            item.formattedContent
        ]
        // Preserve descriptive fields and index long notes/content in separate
        // overlapping chunks so a useful passage is not buried by the title.
        let descriptive = fields.prefix(9).filter { !$0.isEmpty }.joined(separator: ". ")
        let longContent = fields.dropFirst(9).filter { !$0.isEmpty }.joined(separator: "\n")
        var parts = [String(descriptive.prefix(1000))]
        let chars = Array(longContent.prefix(12_000))
        var offset = 0
        while offset < chars.count && parts.count < 9 {
            parts.append(String(chars[offset..<min(offset + 700, chars.count)]))
            offset += 560
        }
        passages = parts.filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        let source = passages.joined(separator: "\u{001F}")
        // Stable FNV-1a fingerprint for detecting edits across launches.
        var hash: UInt64 = 14_695_981_039_346_656_037
        for byte in source.utf8 {
            hash = (hash ^ UInt64(byte)) &* 1_099_511_628_211
        }
        fingerprint = String(hash, radix: 16)
    }
}

/// Search representations remain in the app's local cache; never uploaded.
/// The OS may purge cache files, in which case they are rebuilt from SwiftData.
private actor PersistentSemanticSearchIndex {
    static let shared = PersistentSemanticSearchIndex()

    private struct Entry: Codable {
        var fingerprint: String
        var passages: [String]
        var vectors: [[Float]]
    }
    private struct StoredIndex: Codable {
        var version: Int
        var entries: [String: Entry]
    }

    private let version = 1
    private var loaded = false
    private var entries: [String: Entry] = [:]
    private let embedding = NLEmbedding.sentenceEmbedding(for: .english)

    var count: Int { entries.count }

    private var fileURL: URL {
        let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        return folder.appendingPathComponent("laterbox-semantic-index-v1.json")
    }

    private func loadIfNeeded() {
        guard !loaded else { return }
        loaded = true
        guard let data = try? Data(contentsOf: fileURL),
              let stored = try? JSONDecoder().decode(StoredIndex.self, from: data),
              stored.version == version else { return }
        entries = stored.entries
    }

    func reconcile(_ documents: [SearchIndexDocument]) {
        loadIfNeeded()
        let valid = Set(documents.map(\.id))
        let oldCount = entries.count
        entries = entries.filter { valid.contains($0.key) }
        var changed = entries.count != oldCount
        for document in documents {
            if entries[document.id]?.fingerprint == document.fingerprint { continue }
            let vectors = document.passages.map { text -> [Float] in
                embedding?.vector(for: text).map { $0.map(Float.init) } ?? []
            }
            entries[document.id] = Entry(
                fingerprint: document.fingerprint,
                passages: document.passages,
                vectors: vectors
            )
            changed = true
        }
        guard changed, let data = try? JSONEncoder().encode(StoredIndex(version: version, entries: entries)) else { return }
        // Atomic replacement prevents partial/corrupt indexes on interruption.
        try? data.write(to: fileURL, options: [.atomic, .completeFileProtectionUnlessOpen])
    }

    func search(_ query: String) -> [String] {
        loadIfNeeded()
        guard let vector = embedding?.vector(for: query), !vector.isEmpty else { return [] }
        return entries.compactMap { id, entry -> (String, Double)? in
            let best = entry.vectors.map { cosine(vector, $0) }.max() ?? 0
            // Reject weak correlations instead of returning every saved item.
            guard best >= 0.40 else { return nil }
            return (id, best)
        }
        .sorted { $0.1 > $1.1 }
        .prefix(100)
        .map(\.0)
    }

    private func cosine(_ lhs: [Double], _ rhs: [Float]) -> Double {
        guard lhs.count == rhs.count else { return 0 }
        var dot = 0.0
        var a = 0.0
        var b = 0.0
        for i in lhs.indices {
            let value = Double(rhs[i])
            dot += lhs[i] * value
            a += lhs[i] * lhs[i]
            b += value * value
        }
        guard a > 0, b > 0 else { return 0 }
        return dot / sqrt(a * b)
    }
}
