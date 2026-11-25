//
//  SettingsView.swift
//  laterbox-ios
//
//  Created by Chaste Djaziri on 04.10.26.
//

import SwiftUI
import UserNotifications
import SwiftData

public struct SettingsView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @ObservedObject var coordinator = SyncCoordinator.shared
    @ObservedObject private var lockManager = AppLockManager.shared
    @ObservedObject private var iconManager = AppIconManager.shared
    @ObservedObject private var modelManager = LaterAIModelManager.shared
    @ObservedObject private var shakeManager = ShakeGestureManager.shared
    @StateObject private var storageManager = LocalStorageManager.shared
    @State private var notificationStatus: UNAuthorizationStatus = .notDetermined
    @State private var showingSignOutAlert = false
    @State private var showingSignOutFailure = false
    @State private var signOutFailureMessage = ""
    @State private var showingExitGuestAlert = false
    @State private var showingAuthSheet = false
    @State private var showingDiagnosticsSheet = false
    private let isTabRoot: Bool

    public init(isTabRoot: Bool = false) {
        self.isTabRoot = isTabRoot
    }

    public var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()

            ScrollView(.vertical, showsIndicators: false) {
                VStack(spacing: 16) {
                    // Clear, background-free header shared with the Inbox and Library.
                    HStack(spacing: 12) {
                        if !isTabRoot {
                            Button {
                                dismiss()
                                LBHaptic.light()
                            } label: {
                                Image(systemName: "chevron.left")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                    .frame(width: 38, height: 38)
                                    .background(SettingsAppearance.surface(for: colorScheme), in: Circle())
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Back")
                        }

                        VStack(alignment: .leading, spacing: 3) {
                            Text("Settings")
                                .font(.system(size: 27, weight: .bold, design: .rounded))
                                .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                            Text("Customize your LaterBox experience")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                        }

                        Spacer(minLength: 4)

                        Button {
                            if !coordinator.hasCloudPro {
                                LBHaptic.light()
                                coordinator.showingPlansSheet = true
                            }
                        } label: {
                            HStack(spacing: 5) {
                                Circle()
                                    .fill(coordinator.syncHeaderColor)
                                    .frame(width: 7, height: 7)
                                Text(coordinator.syncHeaderTitle)
                                    .font(.caption2.weight(.medium))
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                    .lineLimit(1)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Sync: \(coordinator.syncHeaderTitle)")
                    }
                    .padding(.top, 6)
                    .padding(.bottom, 6)

                    // Profile Card (matching reference layout)
                    NavigationLink(destination: AccountSettingsView()) {
                        HStack(spacing: 14) {
                            ZStack {
                                Circle()
                                    .fill(AppTheme.accent)
                                    .frame(width: 52, height: 52)
                                Image(systemName: "person.fill")
                                    .font(.system(size: 22, weight: .semibold))
                                    .foregroundColor(SettingsAppearance.onAccent)
                            }

                            VStack(alignment: .leading, spacing: 3) {
                                Text("ACCOUNT")
                                    .font(.system(size: 10, weight: .bold))
                                    .tracking(0.8)
                                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))

                                if let email = coordinator.currentUserEmail {
                                    Text(email)
                                        .font(.system(size: 16, weight: .bold))
                                        .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                        .lineLimit(1)

                                    Text(coordinator.isProUser ? "LaterBox Pro Active" : "Free Cloud Account")
                                        .font(.caption.weight(.medium))
                                        .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                } else {
                                    Text("Guest Mode")
                                        .font(.system(size: 16, weight: .bold))
                                        .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))

                                    Text("Local saving active • Tap to sign in")
                                        .font(.caption)
                                        .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                }
                            }

                            Spacer()

                            Image(systemName: "chevron.right")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme).opacity(0.6))
                        }
                        .padding(16)
                        .frame(maxWidth: .infinity)
                        .contentShape(Rectangle())
                        .settingsCard(for: colorScheme, cornerRadius: 18)
                    }
                    .buttonStyle(.plain)

                    settingsGroupHeading("ACCOUNT & NOTIFICATIONS")
                    // Essentials: subscription and notifications
                    VStack(spacing: 0) {
                        NavigationLink(destination: SubscriptionSettingsView()) {
                            groupedRow(
                                icon: "crown",
                                title: "Subscription",
                                badge: coordinator.isProUser ? "Pro" : "Free"
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: NotificationsSettingsView()) {
                            groupedRow(
                                icon: "bell",
                                title: "Notifications",
                                badge: notificationStatusTitle
                            )
                        }
                        .buttonStyle(.plain)
                    }
                    .settingsCard(for: colorScheme, cornerRadius: 18)

                    settingsGroupHeading("PREFERENCES & SYSTEM")
                    // Group 2: Preferences & System
                    VStack(spacing: 0) {
                        NavigationLink(destination: AppIconSelectionView()) {
                            groupedRow(
                                icon: "paintpalette",
                                title: "Appearance",
                                badge: "\(AppIconManager.availableIcons.count) Icons"
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: SecuritySettingsView()) {
                            groupedRow(
                                icon: "hand.raised",
                                title: "Privacy",
                                badge: lockManager.isAppLockEnabled ? "App Lock On" : nil
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: SyncSettingsView()) {
                            groupedRow(
                                icon: "bolt.horizontal.icloud",
                                title: "Sync",
                                badge: coordinator.isAuthenticated ? coordinator.syncState.rawValue : "Local"
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: BackupRestoreView()) {
                            groupedRow(
                                icon: "externaldrive",
                                title: "Backup & Restore",
                                badge: nil
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: ShortcutsSettingsView()) {
                            groupedRow(
                                icon: "plus.square.fill.on.square.fill",
                                title: "Quick Save",
                                badge: "Active"
                            )
                        }
                        .buttonStyle(.plain)
                    }
                    .settingsCard(for: colorScheme, cornerRadius: 18)

                    settingsGroupHeading("TOOLS")
                    // Technical settings live one level below everyday preferences.
                    VStack(spacing: 0) {
                        NavigationLink(destination: AdvancedSettingsView()) {
                            groupedRow(icon: "gearshape.2", title: "Advanced", badge: nil)
                        }
                        .buttonStyle(.plain)
                    }
                    .settingsCard(for: colorScheme, cornerRadius: 18)

                    settingsGroupHeading("HELP & INFORMATION")
                    // Learning, support and app information
                    VStack(spacing: 0) {
                        NavigationLink(destination: LearnLaterBoxView()) {
                            groupedRow(
                                icon: "graduationcap",
                                title: "Learn LaterBox",
                                badge: "Quick Save guide"
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        NavigationLink(destination: SupportRequestView()) {
                            groupedRow(
                                icon: "questionmark.circle",
                                title: "Help",
                                badge: nil
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        Button {
                            LBHaptic.light()
                            showingDiagnosticsSheet = true
                        } label: {
                            groupedRow(
                                icon: "wrench.and.screwdriver",
                                title: "Diagnostics & Error Details",
                                badge: coordinator.lastSyncErrorMessage != nil ? "Issue logged" : nil
                            )
                        }
                        .buttonStyle(.plain)

                        rowDivider

                        // Shake to report toggle row
                        HStack(spacing: 12) {
                            Image(systemName: "iphone.radiowaves.left.and.right")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(SettingsAppearance.onAccent)
                                .frame(width: 34, height: 34)
                                .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 10, style: .continuous))

                            VStack(alignment: .leading, spacing: 2) {
                                Text("Shake to Report Issue")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                Text("Shake device anywhere to view diagnostics")
                                    .font(.caption)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                            }

                            Spacer()

                            Toggle("", isOn: $shakeManager.isShakeEnabled)
                                .labelsHidden()
                                .tint(AppTheme.accent)
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)

                        rowDivider

                        NavigationLink(destination: AboutSettingsView()) {
                            groupedRow(
                                icon: "info.circle",
                                title: "About",
                                badge: AppVersion.currentVersion
                            )
                        }
                        .buttonStyle(.plain)
                    }
                    .settingsCard(for: colorScheme, cornerRadius: 18)

                    // Bottom Session Action Button (matching reference)
                    if coordinator.isAuthenticated {
                        Button(action: {
                            LBHaptic.medium()
                            showingSignOutAlert = true
                        }) {
                            HStack(spacing: 8) {
                                Image(systemName: "rectangle.portrait.and.arrow.right")
                                    .font(.system(size: 15, weight: .semibold))
                                Text("Log Out")
                                    .font(.system(size: 15, weight: .bold))
                            }
                            .foregroundColor(.red)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .fill(SettingsAppearance.surface(for: colorScheme))
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .strokeBorder(SettingsAppearance.border(for: colorScheme), lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                        .padding(.top, 4)
                    } else {
                        VStack(spacing: 10) {
                            Button(action: {
                                LBHaptic.light()
                                showingAuthSheet = true
                            }) {
                                HStack(spacing: 8) {
                                    Image(systemName: "person.crop.circle.badge.plus")
                                        .font(.system(size: 15, weight: .semibold))
                                    Text("Sign In to LaterBox")
                                        .font(.system(size: 15, weight: .bold))
                                }
                                .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(
                                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                                        .fill(SettingsAppearance.surface(for: colorScheme))
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                                        .strokeBorder(SettingsAppearance.border(for: colorScheme), lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)

                            Button(action: {
                                LBHaptic.medium()
                                showingExitGuestAlert = true
                            }) {
                                HStack(spacing: 8) {
                                    Image(systemName: "rectangle.portrait.and.arrow.right")
                                        .font(.system(size: 15, weight: .semibold))
                                    Text("Exit Guest Mode")
                                        .font(.system(size: 15, weight: .bold))
                                }
                                .foregroundColor(.red)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(
                                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                                        .fill(SettingsAppearance.surface(for: colorScheme))
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                                        .strokeBorder(SettingsAppearance.border(for: colorScheme), lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(.top, 4)
                    }

                    // App Version Footer
                    VStack(spacing: 3) {
                        Text("LaterBox for iOS")
                            .font(.caption2)
                            .foregroundColor(.secondary)
                        Text(AppVersion.displayString)
                            .font(.caption2.monospaced())
                            .foregroundColor(.secondary.opacity(0.6))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.top, 6)
                    .padding(.bottom, 24)
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)
                .padding(.bottom, 20)
            }
            .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
        }
        .navigationBarHidden(true)
        .onAppear {
            iconManager.refreshCurrentIcon()
            storageManager.refreshBreakdown()
        }
        .fullScreenCover(isPresented: $showingAuthSheet) {
            NavigationStack {
                AuthView()
            }
        }
        .sheet(isPresented: $showingDiagnosticsSheet) {
            ErrorDiagnosticsSheet(activeScreen: "Settings")
        }
        .alert("Sign Out", isPresented: $showingSignOutAlert) {
            Button("Sign Out & Clear Device", role: .destructive) {
                coordinator.signOutAfterDialog(context: modelContext) { error in
                    signOutFailureMessage = error.localizedDescription
                    showingSignOutFailure = true
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This permanently removes all locally stored LaterBox items, collections, files and unsynced changes from the device. Your cloud account and its data remain unchanged.")
        }
        .alert("Exit Guest Mode", isPresented: $showingExitGuestAlert) {
            Button("Exit & Clear Data", role: .destructive) {
                coordinator.signOutAfterDialog(context: modelContext) { error in
                    signOutFailureMessage = error.localizedDescription
                    showingSignOutFailure = true
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Permanently erase guest items, local files, and unsynced changes from this device.")
        }
        .alert("Could Not Clear Device", isPresented: $showingSignOutFailure) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Sign out was not completed. Try again. \(signOutFailureMessage)")
        }
        .task {
            await refreshNotificationStatus()
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willEnterForegroundNotification)) { _ in
            Task {
                await refreshNotificationStatus()
            }
        }
    }

    // MARK: - Subcomponents

    private func settingsGroupHeading(_ title: String) -> some View {
        Text(title)
            .font(.system(size: 11, weight: .bold))
            .tracking(1)
            .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 3)
            .padding(.top, 3)
    }


    private var rowDivider: some View {
        Divider()
            .background(SettingsAppearance.border(for: colorScheme).opacity(0.7))
            .padding(.leading, 62)
    }

    private func groupedRow(
        icon: String,
        title: String,
        badge: String?
    ) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.system(size: 16, weight: .semibold))
                .foregroundColor(SettingsAppearance.onAccent)
                .frame(width: 34, height: 34)
                .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 10, style: .continuous))

            Text(title)
                .font(.system(size: 15, weight: .semibold))
                .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))

            Spacer()

            if let badge {
                Text(badge)
                    .font(.caption.weight(.medium))
                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
            }

            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme).opacity(0.6))
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .contentShape(Rectangle())
    }

    private var notificationStatusTitle: String {
        switch notificationStatus {
        case .authorized:
            return "Active"
        case .provisional:
            return "Provisional"
        case .denied:
            return "Off"
        case .notDetermined:
            return "Off"
        default:
            return "Off"
        }
    }

    private func refreshNotificationStatus() async {
        let status = await ReturnNotification.currentAuthorizationStatus()
        await MainActor.run {
            self.notificationStatus = status
        }
    }
}
 
private struct AdvancedSettingsView: View {
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Configure AI, review service health, and manage local storage.")
                        .font(.subheadline)
                        .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    VStack(spacing: 0) {
                        NavigationLink(destination: AIModelSettingsView()) {
                            advancedRow("AI Models", icon: "sparkles")
                        }
                        Divider().overlay(SettingsAppearance.border(for: colorScheme))
                        NavigationLink(destination: ServiceStatusView()) {
                            advancedRow("Service Status", icon: "waveform.path.ecg")
                        }
                        Divider().overlay(SettingsAppearance.border(for: colorScheme))
                        NavigationLink(destination: StorageManagementView()) {
                            advancedRow("Storage Management", icon: "internaldrive")
                        }
                    }
                    .buttonStyle(.plain)
                    .settingsCard(for: colorScheme, cornerRadius: 18)
                }
                .padding(20)
            }
        }
        .navigationTitle("Advanced")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func advancedRow(_ title: String, icon: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon).frame(width: 24)
            Text(title).font(.system(size: 15, weight: .semibold))
            Spacer()
            Image(systemName: "chevron.right").foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
        }
        .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
        .padding(16)
        .contentShape(Rectangle())
    }
}

// MARK: - Settings palette and surfaces
// Reuse the Inbox neutral colors to keep the app consistent in both appearances.
enum SettingsAppearance {
    static let onAccent = Color(hex: "171711")
    static func background(for scheme: ColorScheme) -> Color {
        InboxAppearance.background(for: scheme)
    }
    static func surface(for scheme: ColorScheme) -> Color {
        InboxAppearance.surface(for: scheme)
    }
    static func inset(for scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(hex: "1B1D20") : .white
    }
    static func textPrimary(for scheme: ColorScheme) -> Color {
        InboxAppearance.textPrimary(for: scheme)
    }
    static func textSecondary(for scheme: ColorScheme) -> Color {
        InboxAppearance.textSecondary(for: scheme)
    }
    static func textTertiary(for scheme: ColorScheme) -> Color {
        textSecondary(for: scheme).opacity(0.7)
    }
    static func border(for scheme: ColorScheme) -> Color {
        InboxAppearance.border(for: scheme)
    }
}

extension View {
    func settingsCard(for scheme: ColorScheme, cornerRadius: CGFloat = 18) -> some View {
        self.background(
            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                .fill(SettingsAppearance.surface(for: scheme))
        )
        .overlay(
            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                .strokeBorder(SettingsAppearance.border(for: scheme), lineWidth: 1)
        )
    }
}
