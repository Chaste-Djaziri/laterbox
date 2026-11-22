import SwiftUI

public struct AppIconSelectionView: View {
    @Environment(\.colorScheme) private var colorScheme
    @ObservedObject private var coordinator = SyncCoordinator.shared
    @StateObject private var iconManager = AppIconManager.shared
    @State private var selectedCategory = "All"
    @AppStorage("laterbox.showLinkPreviews") private var showLinkPreviews = true

    public init() {}

    private var filteredIcons: [AppIconOption] {
        AppIconManager.availableIcons.filter { selectedCategory == "All" || $0.category == selectedCategory }
    }

    public var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 20) {
                    NavigationLink(destination: AccentColorSettingsView()) {
                        HStack(spacing: 14) {
                            Image(systemName: "paintpalette.fill")
                                .font(.system(size: 19, weight: .semibold))
                                .foregroundStyle(SettingsAppearance.onAccent)
                                .frame(width: 42, height: 42)
                                .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 13))
                            VStack(alignment: .leading, spacing: 3) {
                                Text("Accent Color")
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                                Text("Change LaterBox's primary highlight color")
                                    .font(.system(size: 12))
                                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                            }
                            Spacer(minLength: 4)
                            Circle()
                                .fill(AppTheme.accent)
                                .frame(width: 25, height: 25)
                                .overlay(Circle().strokeBorder(SettingsAppearance.border(for: colorScheme)))
                            Image(systemName: "chevron.right")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                        }
                        .padding(16)
                        .settingsCard(for: colorScheme, cornerRadius: 18)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("Appearance Accent Color")

                    Toggle(isOn: $showLinkPreviews) {
                        HStack(spacing: 13) {
                            Image(systemName: "photo")
                                .font(.system(size: 19, weight: .semibold))
                                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                                .frame(width: 42, height: 42)
                                .background(SettingsAppearance.surface(for: colorScheme), in: RoundedRectangle(cornerRadius: 13))
                            VStack(alignment: .leading, spacing: 3) {
                                Text("Show website preview images")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                                Text("Show OG artwork in saved-item lists")
                                    .font(.system(size: 12))
                                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                            }
                        }
                    }
                    .tint(AppTheme.accent)
                    .padding(16)
                    .settingsCard(for: colorScheme, cornerRadius: 18)
                    .accessibilityIdentifier("Appearance Website Previews")

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Make LaterBox yours")
                            .font(.headline)
                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                        Text("Choose the icon for your home screen.")
                            .font(.subheadline)
                            .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(18)
                    .settingsCard(for: colorScheme, cornerRadius: 20)

                    if !coordinator.isProUser {
                        Button {
                            coordinator.showingPlansSheet = true
                        } label: {
                            HStack(spacing: 10) {
                                Image(systemName: "lock")
                                Text("Unlock alternate icons with Pro")
                                    .font(.subheadline.weight(.medium))
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption)
                            }
                            .foregroundStyle(SettingsAppearance.onAccent)
                            .padding(14)
                            .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 14))
                        }
                        .buttonStyle(.plain)
                    }

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(AppIconManager.categories, id: \.self) { category in
                                Button {
                                    selectedCategory = category
                                    LBHaptic.light()
                                } label: {
                                    Text(category)
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(selectedCategory == category ? SettingsAppearance.onAccent : SettingsAppearance.textPrimary(for: colorScheme))
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 8)
                                        .background(selectedCategory == category ? AppTheme.accent : SettingsAppearance.surface(for: colorScheme), in: Capsule())
                                }
                                .accessibilityAddTraits(selectedCategory == category ? .isSelected : [])
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), spacing: 12)], spacing: 12) {
                        ForEach(filteredIcons) { option in
                            iconButton(option)
                        }
                    }

                    Text("iOS confirms when you change your app icon.")
                        .font(.caption)
                        .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                        .frame(maxWidth: .infinity)
                }
                .padding(20)
            }
        }
        .navigationTitle("Appearance")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { iconManager.refreshCurrentIcon() }
        .alert("Couldn’t Change Icon", isPresented: Binding(
            get: { iconManager.errorMessage != nil },
            set: { if !$0 { iconManager.errorMessage = nil } }
        )) {
            Button("OK") { iconManager.errorMessage = nil }
        } message: {
            Text(iconManager.errorMessage ?? "Please try again.")
        }
    }

    private func iconButton(_ option: AppIconOption) -> some View {
        let selected = iconManager.currentIconId == option.id
        let locked = option.isProOnly && !coordinator.isProUser
        return Button {
            if locked {
                coordinator.showingPlansSheet = true
            } else {
                Task { await iconManager.selectIcon(option) }
            }
        } label: {
            VStack(spacing: 10) {
                Image(option.previewImageName)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 64, height: 64)
                    .clipShape(RoundedRectangle(cornerRadius: 15))
                Text(option.name)
                    .font(.caption.weight(.medium))
                    .multilineTextAlignment(.center)
                    .frame(minHeight: 32)
                Group {
                    if selected {
                        Label("Selected", systemImage: "checkmark")
                    } else if locked {
                        Label("Pro", systemImage: "lock")
                    } else {
                        Text("Apply")
                    }
                }
                .font(.caption2)
                .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
            }
            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .padding(.horizontal, 8)
            .background(SettingsAppearance.surface(for: colorScheme), in: RoundedRectangle(cornerRadius: 18))
            .overlay(RoundedRectangle(cornerRadius: 18).strokeBorder(selected ? SettingsAppearance.textPrimary(for: colorScheme) : SettingsAppearance.border(for: colorScheme), lineWidth: selected ? 1.5 : 1))
        }
        .buttonStyle(.plain)
        .disabled(iconManager.isChanging)
        .accessibilityIdentifier("appicon.\(option.id)")
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private struct AccentPreset: Identifiable {
    let name: String
    let hex: String
    var id: String { hex }
}

private struct AccentColorSettingsView: View {
    @Environment(\.colorScheme) private var colorScheme
    @State private var preference = LaterboxAccentPreference.shared
    @State private var customColor = Color(hex: LaterboxAccentPreference.shared.hex)

    private let presets: [AccentPreset] = [
        .init(name: "LaterBox Green", hex: "#E6EDB0"),
        .init(name: "Mint", hex: "#B4F0D1"),
        .init(name: "Sky", hex: "#BEDFFF"),
        .init(name: "Lavender", hex: "#DDD0FF"),
        .init(name: "Rose", hex: "#FFC9D9"),
        .init(name: "Peach", hex: "#FFD7B5"),
        .init(name: "Lemon", hex: "#FFF0A8"),
        .init(name: "Ice", hex: "#B9ECEC")
    ]

    var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 20) {
                    HStack(spacing: 14) {
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .fill(AppTheme.accent)
                            .frame(width: 68, height: 68)
                            .overlay {
                                Image(systemName: "paintbrush.pointed.fill")
                                    .font(.system(size: 26, weight: .semibold))
                                    .foregroundStyle(Color(hex: "171711"))
                            }
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Your LaterBox color")
                                .font(.headline)
                                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                            Text(preference.hex)
                                .font(.subheadline.monospaced())
                                .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                            Text("Changes apply instantly across the app.")
                                .font(.caption)
                                .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(18)
                    .settingsCard(for: colorScheme, cornerRadius: 20)

                    VStack(alignment: .leading, spacing: 12) {
                        Text("PRESET COLORS")
                            .font(.system(size: 11, weight: .bold))
                            .tracking(0.8)
                            .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))

                        LazyVGrid(columns: [
                            GridItem(.flexible(), spacing: 10),
                            GridItem(.flexible(), spacing: 10),
                            GridItem(.flexible(), spacing: 10),
                            GridItem(.flexible(), spacing: 10)
                        ], spacing: 12) {
                            ForEach(presets) { preset in
                                let selected = preference.hex.caseInsensitiveCompare(preset.hex) == .orderedSame
                                Button {
                                    preference.select(preset.hex)
                                    customColor = Color(hex: preset.hex)
                                    LBHaptic.light()
                                } label: {
                                    VStack(spacing: 8) {
                                        Circle()
                                            .fill(Color(hex: preset.hex))
                                            .frame(width: 52, height: 52)
                                            .overlay {
                                                if selected {
                                                    Image(systemName: "checkmark")
                                                        .font(.system(size: 17, weight: .bold))
                                                        .foregroundStyle(Color(hex: "171711"))
                                                }
                                            }
                                            .overlay {
                                                Circle().strokeBorder(
                                                    selected
                                                        ? SettingsAppearance.textPrimary(for: colorScheme)
                                                        : SettingsAppearance.border(for: colorScheme),
                                                    lineWidth: selected ? 2 : 1
                                                )
                                            }
                                        Text(preset.name)
                                            .font(.system(size: 11, weight: selected ? .semibold : .medium))
                                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                                            .lineLimit(2)
                                            .multilineTextAlignment(.center)
                                            .frame(height: 30, alignment: .top)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel(preset.name)
                                .accessibilityAddTraits(selected ? [.isSelected] : [])
                            }
                        }
                    }
                    .padding(18)
                    .settingsCard(for: colorScheme, cornerRadius: 20)

                    VStack(alignment: .leading, spacing: 12) {
                        ColorPicker("Custom Color", selection: $customColor, supportsOpacity: false)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                            .onChange(of: customColor) { _, newValue in
                                let uiColor = UIColor(newValue)
                                var red: CGFloat = 0
                                var green: CGFloat = 0
                                var blue: CGFloat = 0
                                var alpha: CGFloat = 0
                                guard uiColor.getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return }
                                let hex = String(format: "#%02X%02X%02X",
                                                 Int((red * 255).rounded()),
                                                 Int((green * 255).rounded()),
                                                 Int((blue * 255).rounded()))
                                preference.select(hex)
                            }
                        Text("Choose any color. For readability, lighter accent colors work best with LaterBox's dark icon and label styling.")
                            .font(.caption)
                            .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    }
                    .padding(18)
                    .settingsCard(for: colorScheme, cornerRadius: 20)

                    Button {
                        preference.select(LaterboxAccentPreference.defaultHex)
                        customColor = Color(hex: LaterboxAccentPreference.defaultHex)
                        LBHaptic.light()
                    } label: {
                        Label("Restore Original Green", systemImage: "arrow.counterclockwise")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                    }
                    .buttonStyle(.plain)
                    .settingsCard(for: colorScheme, cornerRadius: 16)
                }
                .padding(20)
            }
        }
        .navigationTitle("Accent Color")
        .navigationBarTitleDisplayMode(.inline)
    }
}
