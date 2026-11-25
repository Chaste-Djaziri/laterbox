import UIKit
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications
import PDFKit
import PhotosUI

@objc(ShareViewController)
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        let model = ShareCaptureModel(context: extensionContext)
        let host = UIHostingController(rootView: ShareChatCaptureScreen(model: model))
        if #available(iOS 26.0, *) {
            // Let the extension's system presentation supply the backdrop.
            view.backgroundColor = .clear
            host.view.backgroundColor = .clear
            host.view.isOpaque = false
        }
        addChild(host)
        view.addSubview(host.view)
        host.view.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            host.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            host.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            host.view.topAnchor.constraint(equalTo: view.topAnchor),
            host.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        host.didMove(toParent: self)
        Task { await model.load() }
    }
}

struct ShareChatMessage: Identifiable, Equatable {
    let id: UUID
    let text: String
    let isUser: Bool
    let timestamp: Date

    init(id: UUID = UUID(), text: String, isUser: Bool, timestamp: Date = Date()) {
        self.id = id
        self.text = text
        self.isUser = isUser
        self.timestamp = timestamp
    }
}

@MainActor final class ShareCaptureModel: ObservableObject {
    @Published var capture = SharedCapture()
    @Published var messages: [ShareChatMessage] = []
    @Published var loading = true
    @Published var saving = false
    @Published var saved = false
    @Published var error: String?
    @Published var needsReturnDate = false
    @Published var isBlankMode = false
    @Published var aiEngineDisplayName = "Later AI"
    @Published var aiEngineShortName = "Later AI"
    @Published var aiSourceDescription = "Auto-filled by Later AI"
    @Published var recommendedReturnDate: Date? = nil
    @Published var suggestedNewCollection: String? = nil

    let context: NSExtensionContext?

    init(context: NSExtensionContext?) { self.context = context }

    private func localSettings() -> SharedAISettings {
        var settings = SharedCaptureStore.loadAISettings()
        // Sharing never sends content to a third-party model.
        settings.selectedProvider = "onDevice"
        return settings
    }

    private func resolveCollectionSuggestion(_ name: String?, available: [String]) {
        guard capture.category.isEmpty, let valid = SharedCaptureCollections.normalizedName(name) else {
            suggestedNewCollection = nil
            return
        }
        if let existing = SharedCaptureCollections.existingName(valid, in: available) {
            capture.category = existing
            suggestedNewCollection = nil
        } else {
            suggestedNewCollection = valid
        }
    }

    func acceptNewCollectionSuggestion() {
        guard let name = suggestedNewCollection else { return }
        capture.category = name // Create only after user approval when imported.
        suggestedNewCollection = nil
    }


    nonisolated static func webLink(in text: String) -> String? {
        guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue),
              let match = detector.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
              let url = match.url, ["http", "https"].contains(url.scheme?.lowercased() ?? "") else { return nil }
        return url.absoluteString
    }
    nonisolated static func webLink(in data: Data) -> String? {
        if let text = String(data: data, encoding: .utf8), let link = webLink(in: text) { return link }
        guard let plist = try? PropertyListSerialization.propertyList(from: data, format: nil),
              let dictionary = plist as? [String: Any],
              dictionary["$archiver"] as? String == "NSKeyedArchiver",
              let objects = dictionary["$objects"] as? [Any] else { return nil }
        for object in objects {
            if let text = object as? String, let link = webLink(in: text) { return link }
        }
        return nil
    }

    func load() async {
        loading = true
        defer { loading = false }

        var detectedUrl: String?
        for item in context?.inputItems as? [NSExtensionItem] ?? [] {
            if let text = item.attributedContentText?.string,
               let url = Self.webLink(in: text) {
                detectedUrl = url
                capture.content += url + "\n"
            }
            for provider in item.attachments ?? [] {
                // YouTube and other apps can provide a URL as plain text data.
                // Prefer extracting that link before handling file representations.
                if let linkType = provider.registeredTypeIdentifiers.first(where: {
                    guard let type = UTType($0) else { return false }
                    return type.conforms(to: .url) || type.conforms(to: .text)
                }) {
                    let sharedData: Data? = await withCheckedContinuation { continuation in
                        provider.loadDataRepresentation(forTypeIdentifier: linkType) { data, _ in
                            continuation.resume(returning: data)
                        }
                    }
                    if let sharedData, let url = Self.webLink(in: sharedData) {
                        detectedUrl = url
                        capture.content += url + "\n"
                        continue
                    }
                }
                // Some share sources expose images only as data, while their
                // URL representation is just a filename. Capture the bytes
                // first so the item receives a real attachment and can sync
                // it to cloud storage.
                if let imageType = provider.registeredTypeIdentifiers.first(where: {
                    guard let type = UTType($0) else { return false }
                    return type.conforms(to: .image) ||
                        (type.conforms(to: .data) && !type.conforms(to: .text) && !type.conforms(to: .url))
                }) {
                    let data: Data? = await withCheckedContinuation { continuation in
                        _ = provider.loadDataRepresentation(forTypeIdentifier: imageType) { data, _ in
                            continuation.resume(returning: data)
                        }
                    }
                    if let data {
                        let ext = UTType(imageType)?.preferredFilenameExtension ?? "data"
                        let temp = FileManager.default.temporaryDirectory
                            .appendingPathComponent("share-\(UUID().uuidString).\(ext)")
                        if (try? data.write(to: temp)) != nil,
                           let attachment = try? SharedCaptureStore.copyFile(temp, type: imageType) {
                            try? FileManager.default.removeItem(at: temp)
                            capture.attachments.append(attachment)
                            continue
                        }
                        try? FileManager.default.removeItem(at: temp)
                    }
                }
                if provider.canLoadObject(ofClass: URL.self) {
                    let loadedUrl: URL? = await withCheckedContinuation { continuation in
                        _ = provider.loadObject(ofClass: URL.self) { obj, _ in
                            continuation.resume(returning: obj)
                        }
                    }
                    if let url = loadedUrl {
                        if url.isFileURL {
                            if ["txt", "text", "url", "webloc"].contains(url.pathExtension.lowercased()),
                               let data = try? Data(contentsOf: url),
                               let link = Self.webLink(in: data) {
                                detectedUrl = link
                                capture.content += link + "\n"
                                continue
                            }
                            let ext = url.pathExtension.isEmpty ? "data" : url.pathExtension
                            let typeId = UTType(filenameExtension: ext)?.identifier ?? UTType.item.identifier
                            if let attachment = try? SharedCaptureStore.copyFile(url, type: typeId) {
                                capture.attachments.append(attachment)
                                continue
                            }
                        } else {
                            detectedUrl = url.absoluteString
                            capture.content += url.absoluteString + "\n"
                            continue
                        }
                    }
                }
                if provider.canLoadObject(ofClass: String.self) {
                    let loadedText: String? = await withCheckedContinuation { continuation in
                        _ = provider.loadObject(ofClass: String.self) { obj, _ in
                            continuation.resume(returning: obj)
                        }
                    }
                    if let text = loadedText {
                        capture.content += text + "\n"
                        if detectedUrl == nil,
                           let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue),
                           let match = detector.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
                           let matchUrl = match.url {
                            detectedUrl = matchUrl.absoluteString
                        }
                        continue
                    }
                }
                guard let type = provider.registeredTypeIdentifiers.first else { continue }
                let loaded: (SharedAttachment?, String?) = await withCheckedContinuation { continuation in
                    provider.loadFileRepresentation(forTypeIdentifier: type) { url, error in
                        guard let url, error == nil else {
                            continuation.resume(returning: (nil, nil))
                            return
                        }
                        if let data = try? Data(contentsOf: url),
                           let link = Self.webLink(in: data) {
                            continuation.resume(returning: (nil, link))
                            return
                        }
                        do {
                            let copied = try SharedCaptureStore.copyFile(url, type: type)
                            continuation.resume(returning: (copied, nil))
                        } catch {
                            continuation.resume(returning: (nil, nil))
                        }
                    }
                }
                if let link = loaded.1 {
                    detectedUrl = link
                    capture.content += link + "\n"
                } else if let attachment = loaded.0 {
                    capture.attachments.append(attachment)
                }
            }
        }

        // 1. Read active AI settings configured by user in Settings
        let aiSettings = localSettings()
        aiEngineDisplayName = "Apple Intelligence / On-device rules"
        aiEngineShortName = "On-device"

        let isBlank = capture.title.isEmpty && capture.content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && capture.attachments.isEmpty
        isBlankMode = isBlank

        if isBlank {
            let greeting = "Quick Save: What would you like to save to LaterBox? Add a note, idea, or paste a link."
            messages.append(ShareChatMessage(text: greeting, isUser: false))
            needsReturnDate = false
            return
        }

        // 2. Perform intelligent capture analysis with the chosen AI engine
        let availableCollections = SharedCaptureStore.loadAvailableCollections()
        let suggestion = LaterAISharedAnalyzer.quickSuggestions(
            content: capture.content, collections: availableCollections)
        if capture.category.isEmpty {
            capture.category = SharedCaptureCollections.existingName(suggestion.category, in: availableCollections) ?? ""
        }
        if capture.returnAt == nil { capture.returnAt = suggestion.returnAt }
        let analysis = await LaterAISharedAnalyzer.analyze(
            content: capture.content,
            attachments: capture.attachments,
            availableCollections: availableCollections,
            settings: aiSettings
        )

        aiSourceDescription = analysis.sourceDescription

        if let analyzedTitle = analysis.title, !analyzedTitle.isEmpty {
            capture.title = analyzedTitle
        } else if capture.title.isEmpty {
            capture.title = capture.attachments.first?.name ?? String(capture.content.trimmingCharacters(in: .whitespacesAndNewlines).prefix(100))
        }

        if let taskContent = analysis.formattedTaskContent, !taskContent.isEmpty {
            capture.content = taskContent
        } else if capture.content.isEmpty && !capture.title.isEmpty {
            capture.content = capture.title
        }

        if let summary = analysis.summary, !summary.isEmpty {
            capture.metadataDescription = summary
        }

        if capture.category.isEmpty {
            resolveCollectionSuggestion(analysis.collectionName, available: availableCollections)
        }

        if !analysis.tags.isEmpty {
            capture.tags = analysis.tags
        }

        if let returnDate = analysis.returnAt {
            capture.returnAt = returnDate
            recommendedReturnDate = returnDate
        }

        if let previewImage = analysis.previewImageUrl, !previewImage.isEmpty, capture.previewImageUrl == nil {
            capture.previewImageUrl = previewImage
        }

        if let siteName = analysis.siteName, !siteName.isEmpty, capture.siteName == nil {
            capture.siteName = siteName
        }

        // Inbuilt fallback enrichment worker for web links if needed
        if let detectedUrl, !analysis.isLinkEnriched {
            await enrichIfLink(detectedUrl)
        }

        // Deterministic classification & contextual tags
        processLocalClassification()

        let tagSummary = capture.tags.isEmpty ? "" : " with tags " + capture.tags.prefix(3).map { "#\($0)" }.joined(separator: " ")
        let question: String
        if let rec = recommendedReturnDate {
            let recFormatted = rec.formatted(date: .abbreviated, time: .shortened)
            question = "[\(aiSourceDescription)] Drafted ‘\(capture.title)’\(tagSummary). Suggested return: \(recFormatted). When would you like to see it again?"
        } else {
            question = "[\(aiSourceDescription)] Drafted ‘\(capture.title)’\(tagSummary). When would you like to see it again?"
        }
        messages.append(ShareChatMessage(text: question, isUser: false))
        needsReturnDate = true
    }

    private func isGenericTitle(_ title: String?) -> Bool {
        guard let raw = title?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else { return true }
        let stripped = raw.trimmingCharacters(in: CharacterSet(charactersIn: "-–—|: •\t\n\r"))
        let lower = stripped.lowercased()
        return lower.isEmpty ||
               lower == "youtube" ||
               lower == "- youtube" ||
               (lower.hasSuffix("youtube") && lower.count <= 14) ||
               lower == "video playlist" ||
               lower.contains("video playlist") ||
               lower == "untitled" ||
               lower.hasPrefix("http://") ||
               lower.hasPrefix("https://") ||
               lower == "watch" ||
               lower == "watch video" ||
               lower == "before you continue to youtube" ||
               lower == "vimeo" ||
               lower == "spotify" ||
               lower == "soundcloud"
    }

    private func cleanTitle(_ title: String?) -> String? {
        guard let raw = title?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else { return nil }
        if isGenericTitle(raw) { return nil }
        var cleaned = raw
        for suffix in [" - YouTube", " | YouTube", " – YouTube", " — YouTube", " - Vimeo", " | Vimeo", " on Spotify"] {
            if cleaned.hasSuffix(suffix) {
                cleaned = String(cleaned.dropLast(suffix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }
        return isGenericTitle(cleaned) ? nil : cleaned
    }

    private func isGenericDescription(_ desc: String?) -> Bool {
        guard let raw = desc?.lowercased().trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else { return true }
        return raw.contains("enjoy the videos and music you love") ||
               raw.contains("upload original content") ||
               raw.contains("share it all with friends, family")
    }

    private func processLocalClassification() {
        if let cleaned = cleanTitle(capture.title), !isGenericTitle(cleaned) {
            capture.title = cleaned
        }

        let host = capture.content.lowercased()
        let site = (capture.siteName ?? "").lowercased()
        let isVideo = site.contains("youtube") || site.contains("vimeo") || host.contains("youtube.com") || host.contains("youtu.be") || host.contains("vimeo.com") || host.contains("tiktok.com") || capture.tags.contains("video")
        let isAudio = site.contains("spotify") || site.contains("soundcloud") || host.contains("spotify.com") || host.contains("soundcloud.com") || capture.tags.contains("audio") || capture.tags.contains("podcast")
        let hasFiles = !capture.attachments.isEmpty

        if capture.category.isEmpty {
            // Auto-categorize only into real collections cached by the main app.
            // Otherwise leave the item unassigned in the Inbox mailbox.
            let preferred = isVideo ? ["Watch Later", "Videos"]
                : isAudio ? ["Listen Later", "Music"]
                : hasFiles ? ["Documents", "Files"]
                : host.contains("http://") || host.contains("https://") ? ["Reading", "Articles"] : []
            let available = SharedCaptureStore.loadAvailableCollections()
            capture.category = preferred.compactMap {
                SharedCaptureCollections.existingName($0, in: available)
            }.first ?? ""
        }

        var inferredTags = capture.tags
        if isVideo && !inferredTags.contains("video") {
            inferredTags.append("video")
        }
        if isAudio && !inferredTags.contains("audio") {
            inferredTags.append("audio")
        }

        // Detect tags from content #hashtags if present
        if let regex = try? NSRegularExpression(pattern: "#([\\w\\p{Unified_Ideograph}\\p{Hiragana}\\p{Katakana}]+)", options: []) {
            let fullText = "\(capture.title) \(capture.content)"
            let matches = regex.matches(in: fullText, range: NSRange(fullText.startIndex..., in: fullText))
            for match in matches {
                if let range = Range(match.range(at: 1), in: fullText) {
                    let tag = String(fullText[range]).lowercased()
                    if tag.count >= 2 && tag.count < 30 {
                        inferredTags.append(tag)
                    }
                }
            }
        }

        let junkTags: Set<String> = [
            "sharing", "camera phone", "video phone", "free", "upload", "playlist", "video playlist",
            "youtube", "watch", "vimeo", "spotify", "http", "https", "www", "untitled"
        ]
        let cleanedTags = inferredTags
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: "#", with: "") }
            .filter { $0.count >= 2 && $0.count < 40 && !junkTags.contains($0.lowercased()) }

        capture.tags = Array(Set(cleanedTags)).sorted()
    }

    private func enrichIfLink(_ rawUrlString: String) async {
        guard let url = URL(string: rawUrlString.trimmingCharacters(in: .whitespacesAndNewlines)),
              let scheme = url.scheme?.lowercased(),
              ["http", "https"].contains(scheme) else { return }

        var oembedTitle: String?
        var oembedAuthor: String?
        var oembedThumb: String?
        var oembedSite = "Web"

        // Fast-path direct oEmbed for YouTube/Vimeo to get authentic video title & author
        let host = url.host?.lowercased() ?? ""
        if host.contains("youtube.com") || host == "youtu.be" || host.contains("vimeo.com") {
            oembedSite = host.contains("vimeo") ? "Vimeo" : "YouTube"
            var oembedUrlString: String?
            if let encoded = url.absoluteString.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) {
                if host.contains("vimeo") {
                    oembedUrlString = "https://vimeo.com/api/oembed.json?url=\(encoded)"
                } else {
                    oembedUrlString = "https://www.youtube.com/oembed?url=\(encoded)&format=json"
                }
            }
            if let oembedUrlString, let oembedUrl = URL(string: oembedUrlString) {
                var ytReq = URLRequest(url: oembedUrl)
                ytReq.timeoutInterval = 5
                if let (ytData, ytResp) = try? await URLSession.shared.data(for: ytReq),
                   (ytResp as? HTTPURLResponse)?.statusCode == 200,
                   let ytJson = try? JSONSerialization.jsonObject(with: ytData) as? [String: Any] {
                    if let rawTitle = (ytJson["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !rawTitle.isEmpty {
                        oembedTitle = cleanTitle(rawTitle) ?? rawTitle
                    }
                    if let author = (ytJson["author_name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !author.isEmpty {
                        oembedAuthor = author
                    }
                    if let thumb = (ytJson["thumbnail_url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !thumb.isEmpty {
                        oembedThumb = thumb.replacingOccurrences(of: "/hqdefault.jpg", with: "/mqdefault.jpg")
                                           .replacingOccurrences(of: "/sddefault.jpg", with: "/mqdefault.jpg")
                    }
                }
            }
        }

        if let oembedTitle, !isGenericTitle(oembedTitle) {
            capture.title = oembedTitle
        }
        if let oembedAuthor {
            capture.siteName = oembedSite
            capture.metadataDescription = "Video by \(oembedAuthor) on \(oembedSite)"
            let junkTags: Set<String> = ["sharing", "camera phone", "video phone", "free", "upload", "playlist", "video playlist", "youtube"]
            let parts = capture.title.components(separatedBy: CharacterSet(charactersIn: "|-:–—[]()•\""))
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
                .filter { $0.count > 2 && $0.count < 35 && !junkTags.contains($0) }
            capture.tags = Array(Set(capture.tags.filter { !junkTags.contains($0) } + parts + [oembedAuthor.lowercased(), "video", oembedSite.lowercased()])).sorted()
        }
        if let oembedThumb {
            capture.previewImageUrl = oembedThumb
        }

        var request = URLRequest(url: URL(string: "https://laterbox.dev/api/enrich")!)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 7
        let body = ["url": url.absoluteString]
        guard let httpBody = try? JSONSerialization.data(withJSONObject: body) else { return }
        request.httpBody = httpBody

        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { return }
            guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }

            let rawTitle = (json["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let site = ((json["siteName"] ?? json["site_name"]) as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let desc = (json["description"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let img = ((json["previewImageUrl"] ?? json["preview_image_url"]) as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
            let keywords = (json["keywords"] as? [String]) ?? []

            let cleanedTitle = cleanTitle(rawTitle)
            let currentIsGeneric = isGenericTitle(capture.title) || capture.title == rawUrlString
            if let cleanedTitle, !isGenericTitle(cleanedTitle) {
                if currentIsGeneric {
                    capture.title = cleanedTitle
                }
            } else if currentIsGeneric, let oembedTitle, !isGenericTitle(oembedTitle) {
                capture.title = oembedTitle
            }

            if let site, !site.isEmpty { capture.siteName = site }
            if let desc, !desc.isEmpty, !isGenericDescription(desc) {
                capture.metadataDescription = desc
            } else if capture.metadataDescription == nil || isGenericDescription(capture.metadataDescription) {
                if let oembedAuthor {
                    capture.metadataDescription = "Video by \(oembedAuthor) on \(capture.siteName ?? oembedSite)"
                }
            }
            if let img, !img.isEmpty, capture.previewImageUrl == nil || capture.previewImageUrl?.isEmpty == true {
                let cleanImg = img.replacingOccurrences(of: "/hqdefault.jpg", with: "/mqdefault.jpg")
                                  .replacingOccurrences(of: "/sddefault.jpg", with: "/mqdefault.jpg")
                capture.previewImageUrl = cleanImg
            }
            if !keywords.isEmpty {
                let junkTags: Set<String> = ["sharing", "camera phone", "video phone", "free", "upload", "playlist", "video playlist", "youtube"]
                let filteredCurrent = capture.tags.filter { !junkTags.contains($0.lowercased()) }
                let filteredKeywords = keywords.map { $0.lowercased() }.filter { !junkTags.contains($0) }
                capture.tags = Array(Set(filteredCurrent + filteredKeywords)).sorted()
            }
        } catch {
            // Non-critical, fallback safely
        }
    }

    func scheduleAndSave(date: Date?, optionLabel: String) async {
        messages.append(ShareChatMessage(text: optionLabel, isUser: true))
        capture.returnAt = date
        needsReturnDate = false
        await save()
    }

    /// Analyze a message from the shared chat composer without saving it yet.
    func analyzeComposerDraft() async {
        let snapshot = capture.content
        let id = capture.id
        loading = true
        defer { loading = false }
        let analysis = await LaterAISharedAnalyzer.analyze(
            content: snapshot,
            attachments: capture.attachments,
            availableCollections: SharedCaptureStore.loadAvailableCollections(),
            settings: localSettings()
        )
        guard capture.id == id, capture.content == snapshot else { return }
        if capture.title.isEmpty {
            capture.title = analysis.title ?? capture.attachments.first?.name ?? ""
        }
        if capture.category.isEmpty {
            resolveCollectionSuggestion(
                analysis.collectionName, available: SharedCaptureStore.loadAvailableCollections()
            )
        }
        if capture.tags.isEmpty {
            capture.tags = analysis.tags
        }
        if capture.metadataDescription == nil {
            capture.metadataDescription = analysis.summary
        }
        if capture.previewImageUrl == nil {
            capture.previewImageUrl = analysis.previewImageUrl
        }
        if capture.siteName == nil {
            capture.siteName = analysis.siteName
        }
        if capture.returnAt == nil {
            capture.returnAt = analysis.returnAt
        }
    }

    func save() async {
        if capture.content.isEmpty && !capture.title.isEmpty {
            capture.content = capture.title
        }
        guard !saving, (!capture.content.isEmpty || !capture.attachments.isEmpty) else { return }
        saving = true
        defer { saving = false }
        do {
            // A mailbox is not a collection, even for older queued drafts.
            capture.category = SharedCaptureCollections.normalizedName(capture.category) ?? ""
            // Never infer a collection just because the save belongs to the Inbox mailbox.
            try SharedCaptureStore.save(capture)
            saved = true
            _ = try? await ReturnNotification.update(id: capture.id, title: capture.title, description: capture.metadataDescription ?? capture.content, date: capture.returnAt)
            let desc = capture.returnAt.map { "for \($0.formatted(date: .abbreviated, time: .shortened))" } ?? "with no reminder (inbox)"
            messages.append(ShareChatMessage(text: "Scheduled ‘\(capture.title)’ \(desc). Saved to your LaterBox vault.", isUser: false))
        } catch {
            self.error = "Save failed: \(error.localizedDescription)"
        }
    }

    func undo() {
        messages.append(ShareChatMessage(text: "Undo save", isUser: true))
        do {
            let file = try SharedCaptureStore.root().appendingPathComponent("Captures/\(capture.id).json")
            if FileManager.default.fileExists(atPath: file.path) {
                try FileManager.default.removeItem(at: file)
            }
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [capture.id])
            saved = false
            needsReturnDate = false
            messages.append(ShareChatMessage(text: "Removed ‘\(capture.title)’ from your vault. You can save again whenever you're ready.", isUser: false))
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Blank share-extension entry uses the same message -> review -> return-choice
    /// workflow as an item arriving through the iOS share sheet.
    func prepareBlankMessage(_ text: String) async {
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !loading, !clean.isEmpty || !capture.attachments.isEmpty else { return }
        loading = true
        defer { loading = false }
        if !clean.isEmpty { capture.content = clean }
        messages.append(ShareChatMessage(
            text: clean.isEmpty ? capture.attachments.map(\.name).joined(separator: ", ") : clean,
            isUser: true))
        let settings = localSettings()
        let analysis = await LaterAISharedAnalyzer.analyze(
            content: capture.content,
            attachments: capture.attachments,
            availableCollections: SharedCaptureStore.loadAvailableCollections(),
            settings: settings
        )
        if capture.title.isEmpty {
            capture.title = analysis.title ?? capture.attachments.first?.name ?? "Saved note"
        }
        if let summary = analysis.summary { capture.metadataDescription = summary }
        if capture.category.isEmpty {
            resolveCollectionSuggestion(
                analysis.collectionName, available: SharedCaptureStore.loadAvailableCollections()
            )
        }
        if capture.tags.isEmpty { capture.tags = analysis.tags }
        if let site = analysis.siteName { capture.siteName = site }
        if let image = analysis.previewImageUrl { capture.previewImageUrl = image }
        recommendedReturnDate = analysis.returnAt
        isBlankMode = false
        needsReturnDate = true
        messages.append(ShareChatMessage(
            text: "I've prepared ‘\(capture.title)’ for LaterBox. When would you like to see it again?",
            isUser: false))
    }

    func saveBlankItem(title: String, content: String, category: String, tags: [String], returnAt: Date?) async {
        let cleanContent = content.trimmingCharacters(in: .whitespacesAndNewlines)
        var cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)

        let aiSettings = localSettings()
        let availableCollections = SharedCaptureStore.loadAvailableCollections()
        let analysis = await LaterAISharedAnalyzer.analyze(
            content: cleanContent.isEmpty ? cleanTitle : cleanContent,
            attachments: capture.attachments,
            availableCollections: availableCollections,
            settings: aiSettings
        )

        if cleanTitle.isEmpty {
            cleanTitle = analysis.title ?? capture.attachments.first?.name ?? "Quick Note"
        }

        capture.title = cleanTitle
        if let formattedTask = analysis.formattedTaskContent, !formattedTask.isEmpty {
            capture.content = formattedTask
        } else {
            capture.content = cleanContent.isEmpty ? cleanTitle : cleanContent
        }

        // Only explicit user-entered collection names may create a new one.
        // Automatic suggestions must match an existing collection.
        if let explicit = SharedCaptureCollections.normalizedName(category) {
            capture.category = explicit
        } else {
            resolveCollectionSuggestion(analysis.collectionName, available: availableCollections)
        }

        var allTags = Set(tags)
        for t in analysis.tags { allTags.insert(t) }
        capture.tags = Array(allTags).sorted()

        capture.returnAt = returnAt
        if let previewImage = analysis.previewImageUrl, !previewImage.isEmpty {
            capture.previewImageUrl = previewImage
        }
        if let site = analysis.siteName, !site.isEmpty {
            capture.siteName = site
        }
        if let desc = analysis.summary, !desc.isEmpty {
            capture.metadataDescription = desc
        }

        // Detect if link
        if let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue),
           let match = detector.firstMatch(in: capture.content, range: NSRange(capture.content.startIndex..., in: capture.content)),
           let matchUrl = match.url {
            await enrichIfLink(matchUrl.absoluteString)
            processLocalClassification()
        }

        await save()
    }

    func reset() {
        messages = []
        saved = false
        error = nil
        if isBlankMode {
            needsReturnDate = false
            let greeting = "Quick Save: What would you like to save to LaterBox? Add a note, idea, or paste a link."
            messages.append(ShareChatMessage(text: greeting, isUser: false))
        } else {
            needsReturnDate = true
            let tagSummary = capture.tags.isEmpty ? "" : " with tags " + capture.tags.prefix(3).map { "#\($0)" }.joined(separator: " ")
            let question = "I've drafted ‘\(capture.title)’\(tagSummary). When would you like to see it again?"
            messages.append(ShareChatMessage(text: question, isUser: false))
        }
    }
}

private struct ShareAttachmentPreviewCard: View {
    let attachment: SharedAttachment
    @State private var preview: UIImage?
    @State private var fileSize: Int64 = 0
    @State private var isPDF = false

    private var type: UTType {
        UTType(attachment.typeIdentifier) ?? UTType(filenameExtension: (attachment.name as NSString).pathExtension) ?? .item
    }

    private var kindLabel: String {
        if type.conforms(to: .image) { return "Image" }
        if type.conforms(to: .pdf) { return "PDF document" }
        if type.conforms(to: .text) || type.conforms(to: .sourceCode) { return "Text document" }
        if type.conforms(to: .audio) { return "Audio" }
        if type.conforms(to: .movie) { return "Video" }
        return type.localizedDescription ?? "Document"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let preview {
                Image(uiImage: preview)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: .infinity)
                    .frame(height: 170)
                    .background(Color.black.opacity(0.32))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .padding(10)
            } else {
                HStack(spacing: 14) {
                    Image(systemName: iconName)
                        .font(.system(size: 25, weight: .semibold))
                        .foregroundColor(LaterAIStyle.accent)
                        .frame(width: 52, height: 52)
                        .background(LaterAIStyle.accent.opacity(0.12), in: RoundedRectangle(cornerRadius: 13))
                    VStack(alignment: .leading, spacing: 4) {
                        Text(kindLabel.uppercased())
                            .font(.system(size: 10, weight: .bold))
                            .tracking(0.8)
                            .foregroundColor(LaterAIStyle.accent)
                        Text("Document ready to save")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(.white)
                    }
                    Spacer()
                }
                .padding(14)
            }

            VStack(alignment: .leading, spacing: 7) {
                Text(attachment.name)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.white)
                    .lineLimit(2)
                HStack(spacing: 8) {
                    Text(kindLabel)
                    Text("•")
                    Text(ByteCountFormatter.string(fromByteCount: fileSize, countStyle: .file))
                    if isPDF { Text("• Preview") }
                    Spacer()
                }
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(.white.opacity(0.55))
            }
            .padding(.horizontal, 15)
            .padding(.bottom, 15)
        }
        .background(Color(white: 24.0 / 255), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Color.white.opacity(0.09), lineWidth: 1))
        .task { loadPreview() }
    }

    private var iconName: String {
        if type.conforms(to: .pdf) { return "doc.richtext.fill" }
        if type.conforms(to: .text) || type.conforms(to: .sourceCode) { return "doc.text.fill" }
        if type.conforms(to: .audio) { return "waveform" }
        if type.conforms(to: .movie) { return "film.fill" }
        if type.conforms(to: .archive) { return "archivebox.fill" }
        return "doc.fill"
    }

    private func loadPreview() {
        guard let url = try? SharedCaptureStore.fileURL(attachment) else { return }
        fileSize = (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize).map(Int64.init) ?? attachment.byteSize ?? 0
        if type.conforms(to: .image) {
            preview = UIImage(contentsOfFile: url.path)
        } else if type.conforms(to: .pdf), let document = PDFDocument(url: url), let page = document.page(at: 0) {
            isPDF = true
            preview = page.thumbnail(of: CGSize(width: 900, height: 1200), for: .mediaBox)
        }
    }
}

struct ShareCaptureView: View {
    @ObservedObject var model: ShareCaptureModel
    @State private var chooseReturnDate = false
    @State private var selectedReturnDate = Date().addingTimeInterval(86400)
    @State private var showEditSheet = false
    @State private var messageInput = ""
    @State private var showingAttachmentActions = false
    @State private var showingFilePicker = false
    @State private var showingPhotoPicker = false
    @State private var selectedPhoto: PhotosPickerItem?

    var body: some View {
        VStack(spacing: 0) {
            LaterAIHeader(
                title: model.isBlankMode ? "Quick Save to LaterBox" : "Save to LaterBox",
                canReset: !model.messages.isEmpty,
                close: close,
                reset: {
                    withAnimation {
                        model.reset()
                    }
                }
            )

            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        if !model.isBlankMode {
                            sharedPreviewCard
                        } else if !model.capture.attachments.isEmpty {
                            ForEach(model.capture.attachments) { attachment in
                                ShareAttachmentPreviewCard(attachment: attachment)
                            }
                        }

                        ForEach(model.messages) { message in
                            LaterAIChatRow(text: message.text,
                                           isUser: message.isUser,
                                           timestamp: message.timestamp)
                        }

                        if model.loading {
                            LaterAIThinkingIndicator(thinking: model.loading, statusText: "Analyzing with \(model.aiEngineDisplayName)...")
                        }

                        if let error = model.error {
                            HStack(alignment: .top, spacing: 10) {
                                Image(systemName: "exclamationmark.triangle.fill")
                                    .foregroundColor(.orange)
                                Text(error)
                                    .font(.system(size: 13))
                                    .foregroundColor(.white.opacity(0.85))
                            }
                            .padding(14)
                            .background(Color(white: 20.0/255), in: RoundedRectangle(cornerRadius: 14))
                        }

                        Color.clear.frame(height: 20).id("bottomAnchor")
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 14)
                    .padding(.bottom, 20)
                }
                .onChange(of: model.messages.count) { _, _ in
                    withAnimation(.easeOut(duration: 0.25)) {
                        proxy.scrollTo("bottomAnchor", anchor: .bottom)
                    }
                }
                .onChange(of: model.loading) { _, loading in
                    if loading {
                        withAnimation(.easeOut(duration: 0.25)) {
                            proxy.scrollTo("bottomAnchor", anchor: .bottom)
                        }
                    }
                }
            }

            if model.isBlankMode && !model.saved {
                LaterAIComposer(
                    text: $messageInput,
                    thinking: model.loading,
                    attach: { showingAttachmentActions = true },
                    send: { sendBlankMessage() }
                )
                if !model.capture.attachments.isEmpty {
                    Button("Review attached files") { sendBlankMessage() }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(LaterAIStyle.accent)
                        .padding(.bottom, 10)
                }
            } else if !model.loading && !activeOptions.isEmpty {
                LaterAIOptionsDock(
                    title: optionsTitle,
                    options: activeOptions,
                    onManualType: nil
                )
            }
        }
        .background(Color.black.ignoresSafeArea())
        .foregroundStyle(.white)
        .preferredColorScheme(.dark)
        .sheet(isPresented: $chooseReturnDate) {
            NavigationStack {
                VStack(spacing: 0) {
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 16) {
                            DatePicker(
                                "Return Date",
                                selection: $selectedReturnDate,
                                in: Date()...,
                                displayedComponents: [.date, .hourAndMinute]
                            )
                            .datePickerStyle(.graphical)
                            .tint(LaterAIStyle.accent)
                            .environment(\.colorScheme, .dark)
                            .padding()
                            .background(Color(white: 20.0/255), in: RoundedRectangle(cornerRadius: 16))
                        }
                        .padding(16)
                    }

                    // Pinned bottom confirmation dock (fixed even when half expanded)
                    VStack(spacing: 0) {
                        Divider().background(Color.white.opacity(0.10))
                        Button(action: {
                            chooseReturnDate = false
                            let label = selectedReturnDate.formatted(date: .abbreviated, time: .shortened)
                            sendOptionReply(label) {
                                Task { await model.scheduleAndSave(date: selectedReturnDate, optionLabel: label) }
                            }
                        }) {
                            Text("Confirm Return Date")
                                .font(.system(size: 16, weight: .bold))
                                .foregroundColor(.black)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(LaterAIStyle.accent, in: RoundedRectangle(cornerRadius: 14))
                        }
                        .buttonStyle(.plain)
                        .padding(.horizontal, 16)
                        .padding(.top, 12)
                        .padding(.bottom, 12)
                    }
                    .background(Color.black.ignoresSafeArea(edges: .bottom))
                }
                .background(Color.black.ignoresSafeArea())
                .navigationTitle("Select Return Date")
                .navigationBarTitleDisplayMode(.inline)
                .toolbarColorScheme(.dark, for: .navigationBar)
                .toolbarBackground(Color.black, for: .navigationBar)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") { chooseReturnDate = false }
                            .foregroundColor(LaterAIStyle.accent)
                    }
                }
            }
            .preferredColorScheme(.dark)
            .presentationDetents([.medium, .large])
        }
        .confirmationDialog("Add to LaterBox", isPresented: $showingAttachmentActions) {
            Button("Document or File", systemImage: "doc") { showingFilePicker = true }
            Button("Photo", systemImage: "photo") { showingPhotoPicker = true }
        }
        .fileImporter(isPresented: $showingFilePicker,
                      allowedContentTypes: [.item],
                      allowsMultipleSelection: true,
                      onCompletion: importSharedFiles)
        .photosPicker(isPresented: $showingPhotoPicker,
                      selection: $selectedPhoto,
                      matching: .images)
        .onChange(of: selectedPhoto) { _, photo in
            importSharedPhoto(photo)
        }
        .sheet(isPresented: $showEditSheet) {
            ShareEditSheet(capture: $model.capture) {
                model.messages.append(ShareChatMessage(
                    text: "Updated details for ‘\(model.capture.title)’.",
                    isUser: false
                ))
                if model.saved {
                    try? SharedCaptureStore.save(model.capture)
                }
            }
        }
    }

    // MARK: - Shared Preview Card
    private var sharedPreviewCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let imgUrl = model.capture.previewImageUrl, let url = URL(string: imgUrl), !imgUrl.isEmpty {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image
                            .resizable()
                            .aspectRatio(contentMode: .fill)
                            .frame(maxWidth: .infinity, maxHeight: 120)
                            .clipped()
                            .overlay(
                                LinearGradient(
                                    colors: [Color.clear, Color.black.opacity(0.85)],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                            .overlay(alignment: .bottomLeading) {
                                HStack(spacing: 8) {
                                    Image(systemName: "globe")
                                        .font(.caption.weight(.bold))
                                        .foregroundColor(LaterAIStyle.accent)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(model.capture.title)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundColor(.white)
                                            .lineLimit(1)
                                        if let site = model.capture.siteName {
                                            Text(site)
                                                .font(.caption2)
                                                .foregroundColor(.white.opacity(0.6))
                                        }
                                    }
                                    Spacer()
                                    Image(systemName: "arrow.up.right")
                                        .font(.caption.weight(.semibold))
                                        .foregroundColor(.white.opacity(0.8))
                                }
                                .padding(.horizontal, 14)
                                .padding(.bottom, 10)
                            }
                    default:
                        EmptyView()
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }

            ForEach(model.capture.attachments) { file in
                ShareAttachmentPreviewCard(attachment: file)
            }

            // Return Countdown Badge
            if let returnDate = model.capture.returnAt {
                HStack(spacing: 10) {
                    Image(systemName: "timer")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(LaterAIStyle.accent)

                    VStack(alignment: .leading, spacing: 2) {
                        Text("RETURN SCHEDULED")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(LaterAIStyle.accent)
                            .tracking(0.6)

                        HStack(spacing: 4) {
                            Text("Returning in")
                                .foregroundColor(.white.opacity(0.85))
                            Text(returnDate, style: .relative)
                                .fontWeight(.bold)
                                .foregroundColor(LaterAIStyle.accent)
                            Text("(\(returnDate.formatted(date: .omitted, time: .shortened)))")
                                .foregroundColor(.white.opacity(0.55))
                        }
                        .font(.system(size: 12))
                    }

                    Spacer()

                    Button(action: {
                        withAnimation {
                            model.capture.returnAt = nil
                            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [model.capture.id])
                        }
                    }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 15))
                            .foregroundColor(.white.opacity(0.40))
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 9)
                .background(Color(white: 22.0/255), in: RoundedRectangle(cornerRadius: 14))
                .overlay(
                    RoundedRectangle(cornerRadius: 14)
                        .strokeBorder(LaterAIStyle.accent.opacity(0.25), lineWidth: 1)
                )
            }
        }
    }

    // MARK: - Options Popups Dock
    private var activeOptions: [LaterAIOptionItem] {
        guard !model.loading else { return [] }
        if model.isBlankMode && !model.saved {
            return []
        }

        if model.needsReturnDate {
            var options: [LaterAIOptionItem] = []

            if let recDate = model.recommendedReturnDate {
                let recFormatted = recDate.formatted(date: .abbreviated, time: .shortened)
                options.append(
                    LaterAIOptionItem(
                        title: "Recommended: \(recFormatted)",
                        subtitle: "Deduced by \(model.aiEngineShortName)",
                        icon: "sparkles",
                        isPrimary: true
                    ) {
                        sendOptionReply("Recommended: \(recFormatted)") {
                            Task { await model.scheduleAndSave(date: recDate, optionLabel: "Recommended: \(recFormatted)") }
                        }
                    }
                )
            }

            options.append(contentsOf: [
                LaterAIOptionItem(
                    title: "In 10 Minutes",
                    subtitle: "Quick return",
                    icon: "timer",
                    isPrimary: model.recommendedReturnDate == nil
                ) {
                    let tenMin = Date().addingTimeInterval(600)
                    sendOptionReply("In 10 minutes") {
                        Task { await model.scheduleAndSave(date: tenMin, optionLabel: "In 10 minutes") }
                    }
                },
                LaterAIOptionItem(
                    title: "In 1 Hour",
                    subtitle: "Later today",
                    icon: "clock.arrow.circlepath",
                    isPrimary: false
                ) {
                    let oneHour = Date().addingTimeInterval(3600)
                    sendOptionReply("In 1 hour") {
                        Task { await model.scheduleAndSave(date: oneHour, optionLabel: "In 1 hour") }
                    }
                },
                LaterAIOptionItem(
                    title: "Tomorrow",
                    subtitle: "9:00 AM",
                    icon: "calendar.badge.clock",
                    isPrimary: false
                ) {
                    let tomorrow = Calendar.current.date(bySettingHour: 9, minute: 0, second: 0, of: Date().addingTimeInterval(86400)) ?? Date().addingTimeInterval(86400)
                    sendOptionReply("Tomorrow") {
                        Task { await model.scheduleAndSave(date: tomorrow, optionLabel: "Tomorrow") }
                    }
                },
                LaterAIOptionItem(
                    title: "This Weekend",
                    subtitle: "Saturday 9 AM",
                    icon: "sun.max.fill",
                    isPrimary: false
                ) {
                    let weekend = Calendar.current.nextDate(after: Date(), matching: DateComponents(hour: 9, weekday: 7), matchingPolicy: .nextTime) ?? Date().addingTimeInterval(86400 * 2)
                    sendOptionReply("This weekend") {
                        Task { await model.scheduleAndSave(date: weekend, optionLabel: "This weekend") }
                    }
                },
                LaterAIOptionItem(
                    title: "Next Week",
                    subtitle: "7 days from now",
                    icon: "calendar",
                    isPrimary: false
                ) {
                    let nextWeek = Calendar.current.date(byAdding: .day, value: 7, to: Date()) ?? Date().addingTimeInterval(86400 * 7)
                    sendOptionReply("Next week") {
                        Task { await model.scheduleAndSave(date: nextWeek, optionLabel: "Next week") }
                    }
                },
                LaterAIOptionItem(
                    title: "No Reminder",
                    subtitle: "Inbox only",
                    icon: "tray",
                    isPrimary: false
                ) {
                    sendOptionReply("No reminder") {
                        Task { await model.scheduleAndSave(date: nil, optionLabel: "No reminder") }
                    }
                },
                LaterAIOptionItem(
                    title: "Choose Date",
                    subtitle: "Pick date & time",
                    icon: "slider.horizontal.3",
                    isPrimary: false
                ) {
                    chooseReturnDate = true
                }
            ])

            if model.saved {
                options.append(
                    LaterAIOptionItem(
                        title: "Keep Current",
                        subtitle: "Keep schedule",
                        icon: "arrow.uturn.backward",
                        isPrimary: false
                    ) {
                        sendOptionReply("Keep current schedule") {
                            model.needsReturnDate = false
                        }
                    }
                )
            }

            return options
        }

        if model.saved {
            return [
                LaterAIOptionItem(
                    title: "Done",
                    subtitle: "Close LaterBox",
                    icon: "checkmark.circle.fill",
                    isPrimary: true
                ) {
                    close()
                },
                LaterAIOptionItem(
                    title: "Change Return",
                    subtitle: "Reschedule date",
                    icon: "calendar.badge.clock",
                    isPrimary: false
                ) {
                    sendOptionReply("Change return date") {
                        model.needsReturnDate = true
                        model.messages.append(ShareChatMessage(text: "When would you like to see it again?", isUser: false))
                    }
                },
                LaterAIOptionItem(
                    title: "Edit Details",
                    subtitle: "Title & tags",
                    icon: "pencil",
                    isPrimary: false
                ) {
                    showEditSheet = true
                },
                LaterAIOptionItem(
                    title: "Undo Save",
                    subtitle: "Remove from vault",
                    icon: "arrow.uturn.backward",
                    isPrimary: false
                ) {
                    sendOptionReply("Undo save") {
                        model.undo()
                    }
                }
            ]
        }

        // State where item is not saved (e.g. after undo)
        return [
            LaterAIOptionItem(
                title: "Save to Vault",
                subtitle: "Store item",
                icon: "tray.and.arrow.down.fill",
                isPrimary: true
            ) {
                sendOptionReply("Save to vault") {
                    model.needsReturnDate = true
                    model.messages.append(ShareChatMessage(text: "When would you like to see it again?", isUser: false))
                }
            },
            LaterAIOptionItem(
                title: "Edit Details",
                subtitle: "Title & tags",
                icon: "pencil",
                isPrimary: false
            ) {
                showEditSheet = true
            },
            LaterAIOptionItem(
                title: "Done",
                subtitle: "Close",
                icon: "xmark.circle",
                isPrimary: false
            ) {
                close()
            }
        ]
    }

    private var optionsTitle: String? {
        if model.needsReturnDate {
            return "When would you like to return?"
        } else if model.saved {
            return "Saved item options"
        }
        return "Quick options"
    }

    private func sendOptionReply(_ title: String, action: @escaping () -> Void) {
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        action()
    }


    private func sendBlankMessage() {
        let text = messageInput
        guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ||
              !model.capture.attachments.isEmpty else { return }
        messageInput = ""
        Task { await model.prepareBlankMessage(text) }
    }

    private func importSharedFiles(_ result: Result<[URL], Error>) {
        guard case .success(let urls) = result else { return }
        for url in urls {
            do {
                let kind = UTType(filenameExtension: url.pathExtension)?.identifier ?? UTType.item.identifier
                model.capture.attachments.append(try SharedCaptureStore.copyFile(url, type: kind))
            } catch {
                model.error = error.localizedDescription
            }
        }
    }

    private func importSharedPhoto(_ photo: PhotosPickerItem?) {
        guard let photo else { return }
        Task {
            guard let bytes = try? await photo.loadTransferable(type: Data.self) else { return }
            let kind = photo.supportedContentTypes.first ?? .jpeg
            let ext = kind.preferredFilenameExtension ?? "jpg"
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("share-\(UUID().uuidString).\(ext)")
            do {
                try bytes.write(to: url)
                defer { try? FileManager.default.removeItem(at: url) }
                model.capture.attachments.append(try SharedCaptureStore.copyFile(url, type: kind.identifier))
            } catch {
                model.error = error.localizedDescription
            }
            selectedPhoto = nil
        }
    }

    private func close() {
        model.context?.completeRequest(returningItems: nil)
    }
}

// MARK: - Dark Edit Sheet
struct ShareEditSheet: View {
    @Binding var capture: SharedCapture
    var onSaved: (() -> Void)? = nil
    @Environment(\.dismiss) private var dismiss
    @State private var title: String = ""
    @State private var content: String = ""
    @State private var category: String = ""
    @State private var tagsString = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    fieldBlock(label: "Title") {
                        TextField("", text: $title, prompt: promptText("Enter title..."))
                            .font(.system(size: 15))
                            .foregroundColor(.white)
                    }

                    fieldBlock(label: "Content or Link") {
                        TextField("", text: $content, prompt: promptText("URL or content note..."), axis: .vertical)
                            .font(.system(size: 14))
                            .foregroundColor(.white)
                            .lineLimit(2...6)
                    }

                    fieldBlock(label: "Category") {
                        TextField("", text: $category, prompt: promptText("e.g. Watch Later, Reading..."))
                            .font(.system(size: 15))
                            .foregroundColor(.white)
                    }

                    fieldBlock(label: "Tags") {
                        TextField("", text: $tagsString, prompt: promptText("Comma separated tags..."))
                            .font(.system(size: 15))
                            .foregroundColor(.white)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 22)
                .padding(.bottom, 36)
            }
            .background(Color.black.ignoresSafeArea())
            .preferredColorScheme(.dark)
            .navigationTitle("Edit Details")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .toolbarBackground(Color.black, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .font(.system(size: 15, weight: .medium))
                        .foregroundColor(Color.white.opacity(0.7))
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: saveChanges) {
                        Text("Done")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.black)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 7)
                            .background(LaterAIStyle.accent, in: Capsule())
                    }
                }
            }
            .onAppear {
                title = capture.title
                content = capture.content
                category = capture.category
                tagsString = capture.tags.joined(separator: ", ")
            }
        }
    }

    private func fieldBlock<Content: View>(label: String, @ViewBuilder input: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label.uppercased())
                .font(.system(size: 11, weight: .bold))
                .foregroundColor(Color.white.opacity(0.55))
                .tracking(0.6)

            HStack {
                input()
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .background(Color(white: 22.0/255), in: RoundedRectangle(cornerRadius: 12))
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .strokeBorder(Color.white.opacity(0.12), lineWidth: 1)
            )
        }
    }

    private func promptText(_ text: String) -> Text {
        Text(text).foregroundColor(Color.white.opacity(0.32))
    }

    private func saveChanges() {
        capture.title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        capture.content = content.trimmingCharacters(in: .whitespacesAndNewlines)
        capture.category = SharedCaptureCollections.normalizedName(category) ?? ""
        capture.tags = tagsString.split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: "#", with: "") }
            .filter { !$0.isEmpty }
        onSaved?()
        dismiss()
    }
}

// MARK: - Shared Chat Capture Entry
// Both this extension and the iOS app display ChatCaptureComposer from Shared/.
private struct ShareChatCaptureScreen: View {
    @ObservedObject var model: ShareCaptureModel
    @Environment(\.colorScheme) private var colorScheme

    private var usesLiquidGlass: Bool {
        if #available(iOS 26.0, *) { return true }
        return false
    }

    var body: some View {
        Group {
            if model.loading && model.capture.content.isEmpty && model.capture.attachments.isEmpty {
                ProgressView("Preparing capture…")
                    .tint(LaterAIStyle.accent)
                    .foregroundStyle(LaterAIStyle.textPrimary(for: colorScheme))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background {
                        if usesLiquidGlass {
                            Rectangle().fill(.regularMaterial).ignoresSafeArea()
                        } else {
                            LaterAIStyle.canvas(for: colorScheme).ignoresSafeArea()
                        }
                    }
            } else {
                ChatCaptureComposer(
                    capture: $model.capture,
                    title: "Save to LaterBox",
                    saved: model.saved,
                    isSaving: model.saving,
                    isWorking: model.loading,
                    suggestedCollectionName: model.suggestedNewCollection,
                    onCreateSuggestedCollection: { model.acceptNewCollectionSuggestion() },
                    errorMessage: model.error,
                    onClose: {
                        model.context?.completeRequest(returningItems: nil)
                    },
                    onReview: {
                        Task { await model.analyzeComposerDraft() }
                    },
                    onSave: {
                        Task { await model.save() }
                    },
                    onUndo: {
                        model.undo()
                    },
                    onEditSaved: {
                        // The saved share is still in the group staging area.
                        // Editing then saving overwrites the staged payload.
                        model.saved = false
                    }
                )
            }
        }
        .environment(\.shareCaptureGlass, usesLiquidGlass)
    }
}
