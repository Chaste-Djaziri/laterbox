//
//  AccountSettingsView.swift
//  laterbox-ios
//
//  Created by Chaste Djaziri on 11.10.26.
//

import SwiftUI
import SwiftData
import AuthenticationServices

public struct AccountSettingsView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @ObservedObject private var coordinator = SyncCoordinator.shared
    @State private var showingAuthSheet = false
    @State private var showingSignOutAlert = false
    @State private var showingSignOutFailure = false
    @State private var signOutFailureMessage = ""
    @State private var showingExitGuestAlert = false
    @State private var appleLinkMessage: String?
    @State private var identities: AccountConnectedIdentities?
    @State private var identityOwnerID: String?
    @State private var loadingIdentities = false
    @State private var identityError: String?
    @State private var whopConnected: Bool?
    @State private var passkeyBusy = false
    @State private var passkeyMessage: String?
    @State private var passkeyCount: Int?
    @State private var passkeyRegistration: LaterboxPasskeyRegistration?

    private enum LinkStatus {
        case connected, notConnected, unverified, unknown

        var title: String {
            switch self {
            case .connected: "Connected"
            case .notConnected: "Not connected"
            case .unverified: "Not verified"
            case .unknown: "Unknown"
            }
        }
        var symbol: String {
            switch self {
            case .connected: "checkmark.circle.fill"
            case .notConnected: "circle.dashed"
            case .unverified: "exclamationmark.circle.fill"
            case .unknown: "questionmark.circle"
            }
        }
        var color: Color {
            switch self {
            case .connected: .green
            case .unverified: .orange
            case .notConnected, .unknown: .secondary
            }
        }
    }

    private var verifiedIdentities: AccountConnectedIdentities? {
        guard identityOwnerID == coordinator.currentUserId else { return nil }
        return identities
    }

    private func linkStatus(_ provider: String) -> LinkStatus {
        guard let identities = verifiedIdentities else { return .unknown }
        guard identities.isLinked(provider) else { return .notConnected }
        return provider == "email" && !identities.isEmailVerified ? .unverified : .connected
    }

    public init() {}

    public var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(spacing: 20) {
                    identityCard
                    accountDetailsCard
                    accessCard
                }
                .padding(20)
            }
        }
        .navigationTitle("Account & Profile")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: coordinator.currentUserId) {
            await refreshIdentities()
            await refreshPasskeys()
        }
        .fullScreenCover(isPresented: $showingAuthSheet) {
            NavigationStack { AuthView() }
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
            Text("This permanently removes all LaterBox items, collections, attachments, pending shares, and account settings stored on this device, including unsynced changes. Your cloud data and account are not deleted.")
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
            Text("Permanently remove your local guest items, collections, attachments, and unsynced changes from this device.")
        }
        .alert("Could Not Clear Device", isPresented: $showingSignOutFailure) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Sign out was not completed because some local data could not be removed. Try again. \(signOutFailureMessage)")
        }
    }

    private var identityCard: some View {
        VStack(spacing: 14) {
            Image(systemName: coordinator.isAuthenticated ? "person.crop.circle.fill" : "person.crop.circle")
                .font(.system(size: 38, weight: .semibold))
                .foregroundStyle(SettingsAppearance.onAccent)
                .frame(width: 76, height: 76)
                .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 23, style: .continuous))

            VStack(spacing: 6) {
                Text(coordinator.currentUserEmail ?? "Guest Mode")
                    .font(.system(size: 21, weight: .bold, design: .rounded))
                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)

                Text(coordinator.isAuthenticated
                     ? (coordinator.isProUser ? "LaterBox Pro Active" : "Free Cloud Account")
                     : "Your saved items stay on this device")
                    .font(.subheadline)
                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    .multilineTextAlignment(.center)
            }

            Label(coordinator.isAuthenticated ? "Signed in" : "Local guest",
                  systemImage: coordinator.isAuthenticated ? "checkmark.seal.fill" : "internaldrive")
                .font(.caption.weight(.semibold))
                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(SettingsAppearance.inset(for: colorScheme).opacity(0.8), in: Capsule())
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 18)
        .padding(.vertical, 26)
        .settingsCard(for: colorScheme, cornerRadius: 22)
    }

    private var accountDetailsCard: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Account details")
                .font(.headline)
                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                .padding(.horizontal, 18)
                .padding(.top, 18)
                .padding(.bottom, 8)

            detailRow("Status", value: coordinator.isAuthenticated ? "Signed In" : "Local Guest")
            rowDivider
            detailRow("Plan", value: coordinator.isProUser ? "Pro" : (coordinator.isAuthenticated ? "Free" : "Guest"))
            rowDivider
            detailRow("Cloud Sync", value: coordinator.hasCloudPro ? "Multi-device enabled" : "Local only")
        }
        .padding(.bottom, 4)
        .settingsCard(for: colorScheme, cornerRadius: 20)
    }

    private func detailRow(_ title: String, value: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(title)
                .font(.subheadline)
                .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
            Spacer(minLength: 8)
            Text(value)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                .multilineTextAlignment(.trailing)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 14)
    }

    private var rowDivider: some View {
        Divider()
            .overlay(SettingsAppearance.border(for: colorScheme))
            .padding(.leading, 18)
    }

    private var accessCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text(coordinator.isAuthenticated ? "Connected accounts" : "Get more from LaterBox")
                    .font(.headline)
                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                Spacer()
                if coordinator.isAuthenticated {
                    Button {
                        LBHaptic.light()
                        Task { await refreshIdentities() }
                    } label: {
                        if loadingIdentities {
                            ProgressView().controlSize(.small)
                        } else {
                            Label("Refresh", systemImage: "arrow.clockwise")
                                .font(.caption.weight(.semibold))
                        }
                    }
                    .disabled(loadingIdentities)
                    .buttonStyle(.plain)
                    .accessibilityLabel("Refresh connected accounts")
                }
            }

            if coordinator.isAuthenticated {
                Text("Sign-in methods verified for this LaterBox account.")
                    .font(.subheadline)
                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))

                identityRow(
                    name: "Email", detail: verifiedIdentities?.email ?? coordinator.currentUserEmail ?? "Email sign-in",
                    symbol: "envelope.fill", status: linkStatus("email")
                )
                Divider().overlay(SettingsAppearance.border(for: colorScheme))
                identityRow(
                    name: "Apple", detail: "Sign in with Apple",
                    symbol: "apple.logo", status: linkStatus("apple")
                )
                if let identities = verifiedIdentities {
                    ForEach(identities.providers.subtracting(["email", "apple"]).sorted(), id: \.self) { provider in
                        Divider().overlay(SettingsAppearance.border(for: colorScheme))
                        identityRow(
                            name: providerTitle(provider), detail: "Linked sign-in method",
                            symbol: providerSymbol(provider), status: .connected
                        )
                    }
                }

                Divider().overlay(SettingsAppearance.border(for: colorScheme))
                passkeyRow

                Divider().overlay(SettingsAppearance.border(for: colorScheme))
                identityRow(name: "Whop", detail: "Referral earnings and payouts", symbol: "wallet.pass.fill", status: whopConnected.map { $0 ? .connected : .notConnected } ?? .unknown)
                if whopConnected == false {
                    Button("Connect Whop") {
                        if let url = URL(string: "\(LaterBoxAPIService.shared.billingUrl)/earn") {
                            UIApplication.shared.open(url)
                        }
                    }
                    .font(.caption.weight(.semibold))
                }

                if let identityError {
                    Label(identityError, systemImage: "exclamationmark.triangle")
                        .font(.caption)
                        .foregroundStyle(.orange)
                }

                if verifiedIdentities != nil && linkStatus("apple") == .notConnected {
                    Text("Connect Apple to this account.")
                        .font(.caption)
                        .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    SignInWithAppleButton(.continue, onRequest: { request in
                        request.requestedScopes = [.email, .fullName]
                    }, onCompletion: handleAppleLinkResult)
                    .signInWithAppleButtonStyle(.black)
                    .frame(maxWidth: 375)
                    .frame(height: 48)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }

                if let appleLinkMessage {
                    Text(appleLinkMessage)
                        .font(.caption)
                        .foregroundStyle(appleLinkMessage.hasPrefix("Connected") ? Color.green : Color.red)
                }

                Divider().overlay(SettingsAppearance.border(for: colorScheme))
                sessionButton(title: "Sign Out", icon: "rectangle.portrait.and.arrow.right") {
                    showingSignOutAlert = true
                }
            } else {
                Text("Sign in to access your saved items on the web and manage your connected sign-in methods.")
                    .font(.subheadline)
                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    .fixedSize(horizontal: false, vertical: true)

                Button {
                    LBHaptic.light()
                    showingAuthSheet = true
                } label: {
                    Label("Sign In to LaterBox", systemImage: "person.crop.circle.badge.plus")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 15)
                        .background(AppTheme.darkSurface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)

                Divider().overlay(SettingsAppearance.border(for: colorScheme))
                sessionButton(title: "Exit Guest Mode", icon: "rectangle.portrait.and.arrow.right") {
                    showingExitGuestAlert = true
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .settingsCard(for: colorScheme, cornerRadius: 20)
    }

    private var passkeyRow: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 11) {
                Image(systemName: "person.badge.key.fill")
                    .font(.system(size: 18, weight: .medium))
                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                    .frame(width: 42, height: 42)
                    .background(SettingsAppearance.inset(for: colorScheme),
                                in: RoundedRectangle(cornerRadius: 12))
                VStack(alignment: .leading, spacing: 3) {
                    Text("Passkeys").font(.subheadline.weight(.semibold))
                        .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                    Text("Use Face ID or your device passkey manager")
                        .font(.caption)
                        .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                }
                Spacer(minLength: 4)
                if let count = passkeyCount {
                    Text("\(count) added").font(.caption.weight(.semibold))
                        .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                }
            }

            Button {
                Task { await addPasskey() }
            } label: {
                HStack(spacing: 8) {
                    if passkeyBusy { ProgressView().tint(SettingsAppearance.onAccent) }
                    else { Image(systemName: "plus.circle.fill") }
                    Text(passkeyBusy ? "Adding passkey…" : "Add passkey")
                }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(SettingsAppearance.onAccent)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .background(AppTheme.accent, in: RoundedRectangle(cornerRadius: 13))
            }
            .buttonStyle(.plain)
            .disabled(passkeyBusy)

            if let passkeyMessage {
                Text(passkeyMessage)
                    .font(.caption)
                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.updatesFrequently)
            }
        }
    }

    @MainActor
    private func refreshPasskeys() async {
        guard coordinator.isAuthenticated, let token = coordinator.authToken else {
            passkeyCount = nil
            return
        }
        passkeyCount = try? await LaterboxPasskeyAPI.listCount(token: token)
    }

    @MainActor
    private func addPasskey() async {
        guard coordinator.isAuthenticated, let userID = coordinator.currentUserId,
              let token = coordinator.authToken else {
            passkeyMessage = "Sign in to your LaterBox account before adding a passkey."
            return
        }
        guard let window = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .flatMap({ $0.windows })
            .first(where: { $0.isKeyWindow }) else {
            passkeyMessage = "The passkey prompt could not be displayed. Try again."
            return
        }
        passkeyBusy = true
        passkeyMessage = nil
        defer { passkeyBusy = false }
        do {
            let options = try await LaterboxPasskeyAPI.registrationOptions(token: token)
            guard coordinator.currentUserId == userID else { return }
            let ceremony = LaterboxPasskeyRegistration(anchor: window)
            passkeyRegistration = ceremony // Hold delegate throughout the OS prompt.
            let credential = try await ceremony.register(options: options.options)
            guard coordinator.currentUserId == userID else { return }
            try await LaterboxPasskeyAPI.verify(
                token: token, challengeID: options.challengeID, credential: credential)
            passkeyMessage = "Passkey added to your LaterBox account."
            LBHaptic.success()
            await refreshPasskeys()
        } catch {
            if let auth = error as? ASAuthorizationError, auth.code == .canceled {
                passkeyMessage = "Passkey setup cancelled."
            } else {
                passkeyMessage = error.localizedDescription
            }
        }
        passkeyRegistration = nil
    }

    private func identityRow(name: String, detail: String, symbol: String, status: LinkStatus) -> some View {
        HStack(spacing: 11) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                .frame(width: 42, height: 42)
                .background(SettingsAppearance.inset(for: colorScheme), in: RoundedRectangle(cornerRadius: 12))
            VStack(alignment: .leading, spacing: 3) {
                Text(name)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))
                Text(detail)
                    .font(.caption)
                    .lineLimit(1)
                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
            }
            Spacer(minLength: 6)
            Label(status.title, systemImage: status.symbol)
                .font(.system(size: 10, weight: .semibold))
                .foregroundStyle(status.color)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 9)
                .padding(.vertical, 6)
                .background(status.color.opacity(0.1), in: Capsule())
        }
        .accessibilityElement(children: .combine)
    }

    private func providerTitle(_ provider: String) -> String {
        switch provider {
        case "google": "Google"
        case "github": "GitHub"
        case "facebook": "Facebook"
        case "azure": "Microsoft"
        case "twitter": "X"
        default: provider.capitalized
        }
    }

    private func providerSymbol(_ provider: String) -> String {
        switch provider {
        case "google": "g.circle.fill"
        case "github": "chevron.left.forwardslash.chevron.right"
        case "facebook": "person.2.fill"
        case "azure": "square.grid.2x2.fill"
        default: "person.crop.circle"
        }
    }

    @MainActor
    private func refreshIdentities() async {
        guard coordinator.isAuthenticated,
              let userID = coordinator.currentUserId,
              var token = coordinator.authToken else {
            identities = nil
            identityOwnerID = nil
            identityError = nil
            loadingIdentities = false
            whopConnected = nil
            return
        }
        loadingIdentities = true
        identityError = nil
        defer { loadingIdentities = false }

        do {
            let result: AccountConnectedIdentities
            do {
                result = try await LaterBoxAPIService.shared.fetchConnectedIdentities(token: token, expectedUserID: userID)
            } catch let error as URLError where error.code == .userAuthenticationRequired {
                guard await coordinator.refreshAuthSession(),
                      let refreshedToken = coordinator.authToken else { throw error }
                token = refreshedToken
                result = try await LaterBoxAPIService.shared.fetchConnectedIdentities(token: token, expectedUserID: userID)
            }
            guard coordinator.currentUserId == userID else { return }
            identities = result
            identityOwnerID = userID
            do {
                let earn = try await LaterBoxAPIService.shared.fetchEarnDashboard(token: token)
                if coordinator.currentUserId == userID { whopConnected = earn.payoutConnected }
            } catch {
                if coordinator.currentUserId == userID { whopConnected = nil }
            }
        } catch {
            guard coordinator.currentUserId == userID else { return }
            identities = nil
            identityOwnerID = nil
            identityError = "Unable to verify your connected accounts. Try refreshing."
            whopConnected = nil
        }
    }

    private func sessionButton(title: String, icon: String, action: @escaping () -> Void) -> some View {
        Button {
            LBHaptic.medium()
            action()
        } label: {
            Label(title, systemImage: icon)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.red)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(Color.red.opacity(0.08), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func handleAppleLinkResult(_ result: Result<ASAuthorization, Error>) {
        switch result {
        case .failure(let error):
            guard (error as NSError).code != ASAuthorizationError.canceled.rawValue else { return }
            appleLinkMessage = "Apple connection failed. Please try again."
        case .success(let authorization):
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let identityToken = String(data: tokenData, encoding: .utf8),
                  let sessionToken = coordinator.authToken else {
                appleLinkMessage = "Apple did not return a valid sign-in token."
                return
            }
            Task {
                do {
                    let result = try await LaterBoxAPIService.shared.signInWithApple(
                        identityToken: identityToken,
                        sessionToken: sessionToken
                    )
                    guard result.userId == coordinator.currentUserId else {
                        await MainActor.run { appleLinkMessage = "This Apple account belongs to another LaterBox account." }
                        return
                    }
                    await refreshIdentities()
                    appleLinkMessage = verifiedIdentities?.isLinked("apple") == true
                        ? "Connected to Apple successfully."
                        : "Apple sign-in completed, but the account connection could not be verified."
                } catch {
                    await MainActor.run { appleLinkMessage = "Could not connect Apple. Please try again." }
                }
            }
        }
    }
}


// MARK: - Native Supabase WebAuthn enrollment
// Supabase Auth passkeys are experimental; keep the wire protocol isolated here.
enum LaterboxPasskeyAPI {
    static let relyingPartyID = "app.laterbox.dev"

    struct RegistrationOptions {
        let challengeID: String
        let options: [String: Any]
    }

    static func base64URL(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func decodeBase64URL(_ string: String) throws -> Data {
        let base64 = string.replacingOccurrences(of: "-", with: "+")
            .replacingOccurrences(of: "_", with: "/")
        let padded = base64 + String(repeating: "=", count: (4 - base64.count % 4) % 4)
        guard let data = Data(base64Encoded: padded) else {
            throw NSError(domain: "LaterBoxPasskeys", code: 1,
                          userInfo: [NSLocalizedDescriptionKey: "Invalid passkey challenge from server."])
        }
        return data
    }

    static func request(_ path: String, token: String, method: String = "POST",
                        body: [String: Any]? = nil) async throws -> Any {
        let api = LaterBoxAPIService.shared
        guard let url = URL(string: "\(api.supabaseUrl)/auth/v1/passkeys/\(path)") else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue(api.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("no-store", forHTTPHeaderField: "Cache-Control")
        if method == "POST" {
            request.httpBody = try JSONSerialization.data(withJSONObject: body ?? [:])
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        guard (200..<300).contains(http.statusCode) else {
            let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            let message = json?["msg"] as? String ?? json?["message"] as? String
                ?? json?["error_description"] as? String ?? "Passkey request failed (HTTP \(http.statusCode))."
            throw NSError(domain: "LaterBoxPasskeys", code: http.statusCode,
                          userInfo: [NSLocalizedDescriptionKey: message])
        }
        return try JSONSerialization.jsonObject(with: data)
    }

    static func authenticate(presentationAnchor: UIWindow) async throws
        -> (token: String, refresh: String?, userID: String, email: String) {
        guard let payload = try await request("authentication/options",
                                              token: LaterBoxAPIService.shared.anonKey) as? [String: Any],
              let challengeID = payload["challenge_id"] as? String,
              let options = payload["options"] as? [String: Any],
              let rpID = options["rpId"] as? String, rpID == relyingPartyID else {
            throw NSError(domain: "LaterBoxPasskeys", code: 6,
                          userInfo: [NSLocalizedDescriptionKey: "Invalid passkey sign-in challenge."])
        }
        let ceremony = LaterboxPasskeyRegistration(anchor: presentationAnchor)
        let credential = try await ceremony.authenticate(options: options)
        guard let result = try await request("authentication/verify",
                                            token: LaterBoxAPIService.shared.anonKey,
                                            body: ["challenge_id": challengeID, "credential": credential]) as? [String: Any],
              let token = result["access_token"] as? String,
              let user = result["user"] as? [String: Any],
              let userID = user["id"] as? String,
              let email = user["email"] as? String else {
            throw NSError(domain: "LaterBoxPasskeys", code: 7,
                          userInfo: [NSLocalizedDescriptionKey: "Passkey verification did not return a session."])
        }
        return (token, result["refresh_token"] as? String, userID, email)
    }

    static func registrationOptions(token: String) async throws -> RegistrationOptions {
        guard let payload = try await request("registration/options", token: token) as? [String: Any],
              let challengeID = payload["challenge_id"] as? String,
              let options = payload["options"] as? [String: Any],
              let rp = options["rp"] as? [String: Any],
              let rpID = rp["id"] as? String, rpID == relyingPartyID else {
            throw NSError(domain: "LaterBoxPasskeys", code: 2,
                          userInfo: [NSLocalizedDescriptionKey:
                            "Passkey domain does not match app.laterbox.dev. Check Supabase relying-party settings."])
        }
        return RegistrationOptions(challengeID: challengeID, options: options)
    }

    static func verify(token: String, challengeID: String,
                       credential: [String: Any]) async throws {
        _ = try await request("registration/verify", token: token, body: [
            "challenge_id": challengeID, "credential": credential
        ])
    }

    static func listCount(token: String) async throws -> Int {
        let data = try await request("", token: token, method: "GET")
        if let entries = data as? [[String: Any]] { return entries.count }
        if let envelope = data as? [String: Any],
           let entries = envelope["passkeys"] as? [[String: Any]] { return entries.count }
        throw NSError(domain: "LaterBoxPasskeys", code: 3,
                      userInfo: [NSLocalizedDescriptionKey: "Invalid passkey list response."])
    }
}

@MainActor
final class LaterboxPasskeyRegistration: NSObject,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {

    private let anchor: UIWindow
    private var controller: ASAuthorizationController?
    private var continuation: CheckedContinuation<[String: Any], Error>?

    init(anchor: UIWindow) {
        self.anchor = anchor
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        anchor
    }

    func register(options: [String: Any]) async throws -> [String: Any] {
        guard continuation == nil else { throw URLError(.cannotLoadFromNetwork) }
        guard let challenge = options["challenge"] as? String,
              let user = options["user"] as? [String: Any],
              let userID = user["id"] as? String,
              let username = user["name"] as? String else {
            throw NSError(domain: "LaterBoxPasskeys", code: 4,
                          userInfo: [NSLocalizedDescriptionKey: "Passkey options are incomplete."])
        }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(
            relyingPartyIdentifier: LaterboxPasskeyAPI.relyingPartyID)
        let request = provider.createCredentialRegistrationRequest(
            challenge: try LaterboxPasskeyAPI.decodeBase64URL(challenge),
            name: username,
            userID: try LaterboxPasskeyAPI.decodeBase64URL(userID))
        if #available(iOS 17.4, *),
           let exclusion = options["excludeCredentials"] as? [[String: Any]] {
            request.excludedCredentials = exclusion.compactMap { item in
                guard let id = item["id"] as? String,
                      let data = try? LaterboxPasskeyAPI.decodeBase64URL(id) else { return nil }
                return ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: data)
            }
        }
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        self.controller = controller
        return try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            controller.performRequests()
        }
    }

    func authenticate(options: [String: Any]) async throws -> [String: Any] {
        guard continuation == nil, let challenge = options["challenge"] as? String else {
            throw NSError(domain: "LaterBoxPasskeys", code: 8,
                          userInfo: [NSLocalizedDescriptionKey: "Passkey challenge is missing."])
        }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(
            relyingPartyIdentifier: LaterboxPasskeyAPI.relyingPartyID)
        let request = provider.createCredentialAssertionRequest(
            challenge: try LaterboxPasskeyAPI.decodeBase64URL(challenge))
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        self.controller = controller
        return try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            controller.performRequests()
        }
    }

    func authorizationController(controller: ASAuthorizationController,
                                 didCompleteWithAuthorization authorization: ASAuthorization) {
        if let assertion = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            let rawID = LaterboxPasskeyAPI.base64URL(assertion.credentialID)
            finish(.success([
                "id": rawID,
                "rawId": rawID,
                "type": "public-key",
                "response": [
                    "authenticatorData": LaterboxPasskeyAPI.base64URL(assertion.rawAuthenticatorData),
                    "clientDataJSON": LaterboxPasskeyAPI.base64URL(assertion.rawClientDataJSON),
                    "signature": LaterboxPasskeyAPI.base64URL(assertion.signature),
                    "userHandle": (assertion.userID.map { LaterboxPasskeyAPI.base64URL($0) } as Any?) ?? NSNull()
                ],
                "clientExtensionResults": [:] as [String: String]
            ]))
            return
        }
        guard let registration = authorization.credential
                as? ASAuthorizationPlatformPublicKeyCredentialRegistration,
              let attestation = registration.rawAttestationObject else {
            finish(.failure(NSError(domain: "LaterBoxPasskeys", code: 5,
                                    userInfo: [NSLocalizedDescriptionKey:
                                        "The device did not produce a passkey attestation."])))
            return
        }
        let rawID = LaterboxPasskeyAPI.base64URL(registration.credentialID)
        let credential: [String: Any] = [
            "id": rawID,
            "rawId": rawID,
            "type": "public-key",
            "response": [
                "attestationObject": LaterboxPasskeyAPI.base64URL(attestation),
                "clientDataJSON": LaterboxPasskeyAPI.base64URL(registration.rawClientDataJSON)
            ],
            "clientExtensionResults": [:] as [String: String]
        ]
        finish(.success(credential))
    }

    func authorizationController(controller: ASAuthorizationController,
                                 didCompleteWithError error: Error) {
        finish(.failure(error))
    }

    private func finish(_ result: Result<[String: Any], Error>) {
        let pending = continuation
        continuation = nil
        controller = nil
        pending?.resume(with: result)
    }
}
