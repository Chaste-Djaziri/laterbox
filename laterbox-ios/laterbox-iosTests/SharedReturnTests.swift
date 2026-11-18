import Testing
import SwiftData
import Foundation
@testable import laterbox_ios

@MainActor struct SharedReturnTests {
    @Test func dueReturnsPromoteOnlyScheduledItems() throws {
        let container = try ModelContainer(for: LBItem.self, LBCollection.self, configurations: ModelConfiguration(isStoredInMemoryOnly: true))
        let context = container.mainContext
        let now = Date()
        let due = LBItem(title: "Due", status: .deferred, returnAt: now.addingTimeInterval(-60))
        let future = LBItem(title: "Future", status: .deferred, returnAt: now.addingTimeInterval(60))
        let deleted = LBItem(title: "Deleted", status: .deleted, returnAt: now.addingTimeInterval(-60))
        context.insert(due); context.insert(future); context.insert(deleted); try context.save()
        try SharedCaptureImporter.refresh(context: context, now: now)
        #expect(due.status == "inbox")
        #expect(future.status == "deferred")
        #expect(deleted.status == "deleted")
        #expect(due.returnAt != nil)
        try SharedCaptureImporter.refresh(context: context, now: now)
        #expect(try context.fetchCount(FetchDescriptor<LBItem>()) == 3)
    }
    @Test func nearestScheduledReturnsPrioritizeUpcomingWithoutPastDates() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let future = (1...75).map { number in
            ReturnReminderReconciler.Candidate(
                id: String(format: "item-%03d", number),
                title: "Reminder \(number)",
                body: nil,
                date: now.addingTimeInterval(Double(number) * 60)
            )
        }
        let expired = ReturnReminderReconciler.Candidate(
            id: "expired", title: "Past", body: nil,
            date: now.addingTimeInterval(-60)
        )
        let selected = ReturnReminderReconciler.nearest(
            Array(future.reversed()) + [expired], now: now
        )
        #expect(selected.count == ReturnReminderReconciler.capacity)
        #expect(selected.first?.id == "item-001")
        #expect(selected.last?.id == "item-060")
        #expect(!selected.contains { $0.id == "expired" })
    }

    @Test func attachmentAndCaptureRoundTrip() throws {
        var capture = SharedCapture()
        capture.content = "Original text"
        capture.attachments = [SharedAttachment(name: "sample.pdf", relativePath: "Attachments/a/sample.pdf", typeIdentifier: "com.adobe.pdf")]
        capture.returnAt = Date(timeIntervalSince1970: 1800000000)
        let restored = try JSONDecoder().decode(SharedCapture.self, from: JSONEncoder().encode(capture))
        #expect(restored.id == capture.id)
        #expect(restored.content == capture.content)
        #expect(restored.attachments == capture.attachments)
        #expect(restored.returnAt == capture.returnAt)
    }

    @Test func mailboxFiltersDistinguishInboxTodayAndUpcoming() throws {
        let cal = Calendar.current
        let startOfToday = cal.startOfDay(for: Date())
        let now = cal.date(bySettingHour: 12, minute: 0, second: 0, of: startOfToday)!
        let endOfToday = cal.date(byAdding: .day, value: 1, to: startOfToday)!

        let inboxWithReturn = LBItem(title: "Inbox Item with Return", status: .inbox, returnAt: now.addingTimeInterval(-3600))
        let deferredUpcomingToday = LBItem(title: "Deferred Today", status: .deferred, returnAt: now.addingTimeInterval(3600))
        let deferredLater = LBItem(title: "Deferred Tomorrow", status: .deferred, returnAt: endOfToday.addingTimeInterval(3600))
        let deferredDue = LBItem(title: "Deferred Due", status: .deferred, returnAt: now.addingTimeInterval(-600))
        let deferredSomeday = LBItem(title: "Deferred Someday", status: .deferred, returnAt: nil)

        let allItems = [inboxWithReturn, deferredUpcomingToday, deferredLater, deferredDue, deferredSomeday]

        let inboxFilter: (LBItem) -> Bool = {
            $0.status == ItemStatus.inbox.rawValue ||
            ($0.status == ItemStatus.deferred.rawValue && $0.returnAt != nil && $0.returnAt! <= now)
        }

        let todayFilter: (LBItem) -> Bool = {
            $0.status == ItemStatus.deferred.rawValue &&
            $0.returnAt != nil &&
            $0.returnAt! > now &&
            $0.returnAt! <= endOfToday
        }

        let upcomingFilter: (LBItem) -> Bool = {
            $0.status == ItemStatus.deferred.rawValue &&
            $0.returnAt != nil &&
            $0.returnAt! > endOfToday
        }

        let inboxItems = allItems.filter(inboxFilter)
        let todayItems = allItems.filter(todayFilter)
        let upcomingItems = allItems.filter(upcomingFilter)

        #expect(inboxItems.contains { $0.id == inboxWithReturn.id })
        #expect(inboxItems.contains { $0.id == deferredDue.id })
        #expect(!inboxItems.contains { $0.id == deferredUpcomingToday.id })
        #expect(!inboxItems.contains { $0.id == deferredLater.id })

        #expect(!todayItems.contains { $0.id == inboxWithReturn.id })
        #expect(!todayItems.contains { $0.id == deferredDue.id })
        #expect(todayItems.contains { $0.id == deferredUpcomingToday.id })
        #expect(!todayItems.contains { $0.id == deferredLater.id })

        #expect(!upcomingItems.contains { $0.id == inboxWithReturn.id })
        #expect(!upcomingItems.contains { $0.id == deferredDue.id })
        #expect(!upcomingItems.contains { $0.id == deferredUpcomingToday.id })
        #expect(upcomingItems.contains { $0.id == deferredLater.id })
    }
}
