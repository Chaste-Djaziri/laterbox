// laterbox-ios/laterbox-ios/Views/Components/MainTabView.swift
import SwiftUI
import UIKit

/// Center expanded phone content in the physical window, accounting for the
/// space already reserved by the native side controls.
enum DuoContentLayout {
    static func isExpandedPhone(windowSize: CGSize, isPhone: Bool) -> Bool {
        isPhone && windowSize.height > 0 &&
        windowSize.width >= 700 && windowSize.width > windowSize.height &&
        windowSize.width / windowSize.height < 1.8
    }

    /// An unfolded Duo also has a wide portrait window when rotated upright.
    /// Keep this separate from the landscape-only content margin calculation.
    static func isUprightExpandedPhone(windowSize: CGSize, isPhone: Bool) -> Bool {
        isPhone && windowSize.width >= 600 &&
        windowSize.height > windowSize.width &&
        windowSize.height / windowSize.width < 1.8
    }

    /// Folded Duo phones retain a horizontal system rail even in portrait.
    /// Ordinary portrait phones have symmetric horizontal safe areas.
    static func foldedAuthInsets(windowSize: CGSize, contentFrame: CGRect, isPhone: Bool) -> (left: CGFloat, right: CGFloat)? {
        guard isPhone, windowSize.width > 0, windowSize.height > windowSize.width,
              contentFrame.width >= windowSize.width * 0.65 else { return nil }
        let left = max(0, contentFrame.minX)
        let right = max(0, windowSize.width - contentFrame.maxX)
        guard abs(right - left) >= 32 else { return nil }
        let available = max(0, contentFrame.width - 240)
        return (min(max(0, right - left), available), min(max(0, left - right), available))
    }

    /// Split at the physical center of the display. Balance only the form
    /// around the right half's center, leaving the photo free to fill the left.
    static func authColumns(windowSize: CGSize, contentFrame: CGRect) -> (
        leftWidth: CGFloat, rightWidth: CGFloat, formLeadingPadding: CGFloat, formTrailingPadding: CGFloat
    ) {
        let leftWidth = min(max(0, windowSize.width / 2 - contentFrame.minX), contentFrame.width)
        let rightWidth = max(0, contentFrame.width - leftWidth)
        let rightInset = max(0, windowSize.width - contentFrame.maxX)
        // Keep the form usable in constrained windows rather than exhausting its width.
        let leading = min(rightInset, max(0, rightWidth - 240))
        return (leftWidth, rightWidth, leading, 0)
    }

    static func padding(windowSize: CGSize, contentFrame: CGRect, isPhone: Bool) -> (left: CGFloat, right: CGFloat) {
        guard isExpandedPhone(windowSize: windowSize, isPhone: isPhone),
              contentFrame.width >= windowSize.width * 0.65 else { return (0, 0) }

        let left = max(0, contentFrame.minX)
        let right = max(0, windowSize.width - contentFrame.maxX)
        return (max(0, right - left), max(0, left - right))
    }
}

private struct BalancedDuoContentModifier: ViewModifier {
    @Environment(\.layoutDirection) private var layoutDirection
    let fillsGrainBackground: Bool

    func body(content: Content) -> some View {
        GeometryReader { geometry in
            let window = UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows)
                .first(where: \.isKeyWindow)
            let padding = DuoContentLayout.padding(
                windowSize: window?.bounds.size ?? .zero,
                contentFrame: geometry.frame(in: .global),
                isPhone: UIDevice.current.userInterfaceIdiom == .phone
            )
            let canvasSize = fillsGrainBackground && (padding.left > 0 || padding.right > 0)
                ? window?.bounds.size : nil

            // Keep the background outside the mirrored content padding. The
            // native navigation view can clip its own backdrop to its bounds.
            ZStack {
                if canvasSize != nil {
                    InboxGrainBackground()
                        .ignoresSafeArea(.container)
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }

                content
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .padding(.leading, layoutDirection == .leftToRight ? padding.left : padding.right)
                    .padding(.trailing, layoutDirection == .leftToRight ? padding.right : padding.left)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .environment(\.duoGrainCanvasSize, canvasSize)
        }
    }
}

extension View {
    /// Apply to tab destinations or foreground content, not the native tab rail.
    func balancedDuoContent(fillsGrainBackground: Bool = false) -> some View {
        modifier(BalancedDuoContentModifier(fillsGrainBackground: fillsGrainBackground))
    }
}


/// Five primary destinations. Secondary mailboxes live inside the Library.
enum MainTab: String, CaseIterable, Identifiable {
    case inbox = "Inbox"
    case today = "Today"
    case library = "Library"
    case earn = "Earn"
    case settings = "Settings"

    var id: String { rawValue }

    /// Only the Inbox root owns the custom header; pushed details do not.
    var showsAppHeader: Bool { self == .inbox }

    var symbol: String {
        switch self {
        case .inbox: "tray.full"
        case .today: "calendar"
        case .library: "square.stack"
        case .earn: "dollarsign.circle"
        case .settings: "gearshape"
        }
    }
}

struct MainTabView: View {
    @Environment(\.colorScheme) private var colorScheme
    @State private var selectedTab: MainTab = .inbox
    @ObservedObject private var coordinator = SyncCoordinator.shared
    @ObservedObject private var maintenanceManager = PlatformMaintenanceManager.shared

    var body: some View {
        TabView(selection: $selectedTab) {
            InboxView(isTabRoot: true, quickCaptureRequested: $coordinator.showingQuickCapture)
                .balancedDuoContent(fillsGrainBackground: true)
                .tabItem { Label(MainTab.inbox.rawValue, systemImage: MainTab.inbox.symbol) }
                .tag(MainTab.inbox)

            ReturnsView(initialSegment: .today, isTabRoot: true)
                .balancedDuoContent(fillsGrainBackground: true)
                .tabItem { Label(MainTab.today.rawValue, systemImage: MainTab.today.symbol) }
                .tag(MainTab.today)

            LibraryView()
                .balancedDuoContent(fillsGrainBackground: true)
                .tabItem { Label(MainTab.library.rawValue, systemImage: MainTab.library.symbol) }
                .tag(MainTab.library)

            EarnView()
                .balancedDuoContent(fillsGrainBackground: true)
                .tabItem { Label(MainTab.earn.rawValue, systemImage: MainTab.earn.symbol) }
                .tag(MainTab.earn)

            NavigationStack {
                SettingsView(isTabRoot: true)
            }
            .balancedDuoContent(fillsGrainBackground: true)
            .tabItem { Label(MainTab.settings.rawValue, systemImage: MainTab.settings.symbol) }
            .tag(MainTab.settings)
        }
        .tint(InboxAppearance.textPrimary(for: colorScheme))
        .toolbarBackground(InboxAppearance.background(for: colorScheme), for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
        .accessibilityIdentifier("LaterBox Main Tabs")
        .background(InboxGrainBackground().ignoresSafeArea())
        .overlay(alignment: .bottom) {
            if maintenanceManager.isMaintenanceActive || maintenanceManager.isMaintenanceUpcoming {
                MaintenanceFloatingBannerView()
                    .padding(.horizontal, 16)
                    .padding(.bottom, 60)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .zIndex(100)
            }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: maintenanceManager.isMaintenanceActive)
        .animation(.spring(response: 0.35, dampingFraction: 0.75), value: maintenanceManager.isMaintenanceUpcoming)
        .onChange(of: selectedTab) { previous, current in
            // Feedback for user-driven tab navigation, not automatic Quick Save routing.
            if previous != current && !coordinator.showingQuickCapture {
                LBHaptic.light()
            }
        }
        .onChange(of: coordinator.showingQuickCapture) { _, requested in
            if requested { selectedTab = .inbox }
        }
        .onAppear {
            if coordinator.showingQuickCapture { selectedTab = .inbox }
        }
    }
}
