import SwiftUI

/// iOS only exposes the on-device preference; provider/API-key configuration is not user-facing.
struct AIModelSettingsView: View {
    @Environment(\.colorScheme) private var colorScheme
    @ObservedObject private var modelManager = LaterAIModelManager.shared

    var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 6) {
                        Label("AI Models", systemImage: "sparkles")
                            .font(.title2.bold())
                        Text("Control whether Laterbox uses on-device AI when available.")
                            .font(.subheadline)
                            .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    }

                    VStack(alignment: .leading, spacing: 14) {
                        HStack(spacing: 12) {
                            Image(systemName: "cpu.fill")
                                .font(.system(size: 20))
                                .foregroundColor(.black)
                                .frame(width: 42, height: 42)
                                .background(AppTheme.accent, in: Circle())

                            VStack(alignment: .leading, spacing: 4) {
                                Text("On-Device Model")
                                    .font(.headline)
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                Text(modelManager.deviceHardwareSummary)
                                    .font(.caption)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                            }
                            Spacer()
                        }

                        Toggle("Use On-Device Model", isOn: $modelManager.isOnDeviceModelEnabled)
                            .tint(AppTheme.accent)
                            .disabled(!modelManager.isOnDeviceModelSupported)

                        Text(modelManager.isOnDeviceModelSupported
                             ? "Enabled by default. You can turn this off at any time. Local responses remain available as a fallback."
                             : "On-device models are unavailable on this device. Laterbox uses its offline local assistant instead.")
                            .font(.subheadline)
                            .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                            .fixedSize(horizontal: false, vertical: true)

                        if !modelManager.isOnDeviceModelSupported {
                            Label("Not supported on this device", systemImage: "info.circle")
                                .font(.caption)
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                        }
                    }
                    .padding(18)
                    .background(SettingsAppearance.surface(for: colorScheme), in: RoundedRectangle(cornerRadius: 18))
                    .overlay(
                        RoundedRectangle(cornerRadius: 18)
                            .strokeBorder(SettingsAppearance.border(for: colorScheme), lineWidth: 1)
                    )
                }
                .padding(20)
            }
        }
        .navigationTitle("AI Models")
        .navigationBarTitleDisplayMode(.inline)
    }
}
