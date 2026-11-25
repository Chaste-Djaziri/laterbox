// laterbox-ios/laterbox-ios/Views/Inbox/InboxHeaderView.swift
import SwiftUI

/// This header belongs to the Inbox NavigationStack's root destination.
/// Keeping it in the root prevents a parent-shell height change (and stale
/// ScrollView safe-area inset) during a detail push/pop transition.
struct InboxHeaderView: View {
    @Environment(\.colorScheme) private var colorScheme
    @ObservedObject private var coordinator = SyncCoordinator.shared
    @Binding var refreshPull: CGFloat
    @Binding var refreshIsRunning: Bool

    @Binding var showingCloudUsage: Bool
    @Binding var showingCapture: Bool
    @Binding var logoReplayToken: Int

    enum Presentation {
        case horizontal, logo, capture, storage
    }

    var presentation: Presentation = .horizontal

    @ViewBuilder
    var body: some View {
        switch presentation {
        case .horizontal:
            appHeader
        case .logo:
            logoButton
                .scaleEffect(0.68)
                .frame(width: 34, height: 34)
        case .capture:
            captureButtonContent
                .frame(width: 34, height: 34)
        case .storage:
            storageButton
                .scaleEffect(0.7)
                .frame(width: 34, height: 34)
        }
    }

    @ViewBuilder
    private var captureButton: some View {
        if #available(iOS 26.0, *) {
            // Native Liquid Glass with an interactive response on supported iOS versions.
            captureButtonContent
                .glassEffect(
                    .regular.interactive(),
                    in: RoundedRectangle(cornerRadius: 15, style: .continuous)
                )
        } else {
            // Match the translucent look on older iOS versions.
            captureButtonContent
                .background(
                    .ultraThinMaterial,
                    in: RoundedRectangle(cornerRadius: 15, style: .continuous)
                )
                .overlay {
                    RoundedRectangle(cornerRadius: 15, style: .continuous)
                        .strokeBorder(InboxAppearance.border(for: colorScheme), lineWidth: 1)
                }
        }
    }

    private var captureButtonContent: some View {
        Button {
            LBHaptic.medium()
            showingCapture = true
        } label: {
            Image(systemName: "plus")
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(InboxAppearance.textPrimary(for: colorScheme))
                .frame(width: 44, height: 44)
                .contentShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Capture Item")
        .accessibilityIdentifier("Capture Item")
    }

    private var logoButton: some View {
        Button {
            LBHaptic.light()
            logoReplayToken += 1
        } label: {
            LaterBoxPullRefreshLogo(
                distance: refreshPull,
                refreshing: refreshIsRunning,
                replayToken: logoReplayToken
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel("LaterBox home")
        .accessibilityValue(
            refreshIsRunning ? "Refreshing" :
                refreshPull > 2 ? "Pulling to refresh" : "Ready"
        )
    }

    private var storageButton: some View {
        Button {
            LBHaptic.light()
            showingCloudUsage = true
        } label: {
            CloudStorageUsageRing(
                quota: CloudStorageQuota.from(
                    coordinator.isAuthenticated && !coordinator.isGuestMode
                        ? coordinator.billingEntitlement : nil
                ),
                isSignedIn: coordinator.isAuthenticated && !coordinator.isGuestMode
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(
            coordinator.isAuthenticated && !coordinator.isGuestMode
                ? (CloudStorageQuota.from(coordinator.billingEntitlement).percent.map {
                    "Cloud storage: \(Int($0.rounded())) percent of plan used. View cloud storage."
                } ?? "Cloud storage usage unavailable. View cloud storage.")
                : "Sign in to view cloud storage usage"
        )
        .accessibilityIdentifier("Inbox Storage Usage")
    }

    private var appHeader: some View {
        ZStack {
            logoButton
            HStack {
                captureButton
                Spacer()
                storageButton
            }
        }
        .frame(height: 58)
        .padding(.horizontal, 16)
    }
}

@available(iOS 27.1, *)
struct InboxDuoToolbar: ToolbarContent {
    let logo: InboxHeaderView
    let capture: InboxHeaderView
    let storage: InboxHeaderView
    let upright: Bool

    var body: some ToolbarContent {
        if upright {
            // Left to right: capture, storage, logo. The logo occupies the
            // outermost trailing corner of the native horizontal toolbar.
            ToolbarItem(placement: .topBarTrailing) {
                capture
            }
            .visibilityPriority(.high)

            ToolbarItem(placement: .topBarTrailing) {
                storage
            }
            .visibilityPriority(.high)

            ToolbarItem(placement: .topBarPinnedTrailing) {
                logo
            }
            .visibilityPriority(.high)
        } else {
            verticalItems
        }
    }

    @ToolbarContentBuilder
    private var verticalItems: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            logo
        }
        .axisBehavior(.verticalPreferred)
        .visibilityPriority(.high)

        ToolbarItem(placement: .topBarTrailing) {
            capture
        }
        .axisBehavior(.verticalPreferred)
        .visibilityPriority(.high)

        ToolbarItem(placement: .topBarTrailing) {
            storage
        }
        .axisBehavior(.verticalPreferred)
        .visibilityPriority(.high)
    }
}
