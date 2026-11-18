import Foundation
import SwiftData
import UserNotifications
import UniformTypeIdentifiers

@MainActor enum SharedCaptureImporter {
    static func refresh(context: ModelContext, now: Date = Date()) throws {
        if let pending = try? SharedCaptureStore.pending() {
            for (file, capture) in pending {
                let id = capture.id
                let existing = try context.fetch(FetchDescriptor<LBItem>()).first { $0.id.caseInsensitiveCompare(id) == .orderedSame }
                if let existing {
                    let current = existing.attachmentsData.flatMap { try? JSONDecoder().decode([SharedAttachment].self, from: $0) } ?? []
                    let missing = capture.attachments.filter { asset in !current.contains(where: { $0.id.caseInsensitiveCompare(asset.id) == .orderedSame }) }
                    if !missing.isEmpty {
                        existing.attachmentsData = try JSONEncoder().encode(current + missing)
                        existing.isSyncPending = true
                        existing.updatedAt = now
                        try context.save()
                    }
                } else {
                    // Share Extension and Shortcut imports go through the same
                    // validation, type inference, persistence, and sync path as
                    // the in-app composer. Keep the original capture id so
                    // repeatedly processing the same share stays idempotent.
                    let draft = CaptureDraft.fromShared(capture)
                    _ = try SyncCoordinator.shared.saveDraft(draft, context: context)
                }
                try FileManager.default.removeItem(at: file)
            }
        }
        let items = try context.fetch(FetchDescriptor<LBItem>())
        for item in items where item.status == "deferred" && item.returnAt.map({ $0 <= now }) == true {
            item.status = "inbox"
            item.inboxEnteredAt = now
            item.updatedAt = now
            item.isSyncPending = true
            let id = item.id
            let title = item.title
            let desc = item.notificationDescription
            // Retain the catch-up alert on app launch for overdue returns.
            Task {
                _ = try? await ReturnNotification.notifyReturned(
                    id: id, title: title, description: desc
                )
            }
        }
        try context.save()
    }
}


/// Repairs locally scheduled return alerts after launches, cloud pulls, and
/// changes to notification permissions. Does not require an internet connection.
/// iOS delivers these OS-managed alerts while the app is closed or suspended.
@MainActor
enum ReturnReminderReconciler {
    struct Candidate {
        let id: String
        let title: String
        let body: String?
        let date: Date
    }

    // iOS caps pending notification requests per app at 64. Leave capacity
    // for a test alert and other app notifications; prioritize nearest returns.
    static let capacity = 60

    static func nearest(_ candidates: [Candidate], now: Date = Date()) -> [Candidate] {
        candidates.filter { $0.date > now }
            .sorted {
                if $0.date != $1.date { return $0.date < $1.date }
                return $0.id < $1.id
            }
            .prefix(capacity)
            .map { $0 }
    }

    static func refresh(context: ModelContext) async {
        let center = UNUserNotificationCenter.current()
        let status = await center.notificationSettings().authorizationStatus
        guard status == .authorized || status == .provisional || status == .ephemeral else {
            return
        }
        guard let items = try? context.fetch(FetchDescriptor<LBItem>()) else { return }
        let candidates = nearest(items.compactMap { item -> Candidate? in
            guard item.status == ItemStatus.deferred.rawValue, let date = item.returnAt else {
                return nil
            }
            return Candidate(id: item.id, title: item.title,
                             body: item.notificationDescription, date: date)
        })
        let wanted = Dictionary(candidates.map { ($0.id, $0) },
                                uniquingKeysWith: { first, _ in first })
        let pending = await center.pendingNotificationRequests()
        let scheduled = pending.filter { request in
            let id = request.content.userInfo["itemID"] as? String
            return id != nil && id == request.identifier
        }
        // A canceled, deleted or rescheduled item must not alert later.
        let obsolete = scheduled.filter { wanted[$0.identifier] == nil }.map(\.identifier)
        if !obsolete.isEmpty {
            center.removePendingNotificationRequests(withIdentifiers: obsolete)
        }
        let existingByID = Dictionary(scheduled.map { ($0.identifier, $0) },
                                      uniquingKeysWith: { first, _ in first })
        for candidate in candidates {
            if let request = existingByID[candidate.id],
               let timestamp = request.content.userInfo["scheduledAt"] as? TimeInterval,
               abs(timestamp - candidate.date.timeIntervalSince1970) < 1,
               request.content.title == candidate.title.trimmingCharacters(in: .whitespacesAndNewlines) {
                continue
            }
            // Avoid duplicate alerts: update replaces the previous pending ID.
            _ = try? await ReturnNotification.update(
                id: candidate.id, title: candidate.title,
                description: candidate.body, date: candidate.date
            )
        }
    }
}
