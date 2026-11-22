// LaterBoxMac/MacPasskeyService.swift
import Foundation
import AppKit
import AuthenticationServices

/// Native passkey ceremonies use Supabase Auth challenges; no credentials are stored here.
@MainActor
enum MacPasskeyService {
    static let rpID = "app.laterbox.dev"
    private static let base = "https://ltjisrgldssqskcylcbj.supabase.co"
    private static let publishableKey = "sb_publishable_Rc4e_ik2LE4SR0UrfX-OEQ_5Mu_lw9p"

    static func encoded(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
    static func decoded(_ value: String) throws -> Data {
        let raw = value.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        guard let data = Data(base64Encoded: raw + String(repeating: "=", count: (4 - raw.count % 4) % 4)) else {
            throw NSError(domain: "LaterBoxPasskey", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid passkey challenge."])
        }
        return data
    }
    static func call(_ endpoint: String, token: String? = nil, method: String = "POST", body: [String: Any]? = nil) async throws -> Any {
        guard let url = URL(string: base + "/auth/v1/passkeys/" + endpoint) else { throw URLError(.badURL) }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue(publishableKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer " + (token ?? publishableKey), forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if method == "POST" { req.httpBody = try JSONSerialization.data(withJSONObject: body ?? [:]) }
        let (data, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if !(200..<300).contains(http.statusCode) {
            let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            let message = json?["message"] as? String ?? json?["msg"] as? String ??
                json?["error_description"] as? String ?? "Passkey request failed."
            throw NSError(domain: "LaterBoxPasskey", code: http.statusCode,
                          userInfo: [NSLocalizedDescriptionKey: message])
        }
        return try JSONSerialization.jsonObject(with: data)
    }

    static func authenticate(anchor: NSWindow) async throws -> Data {
        guard let start = try await call("authentication/options") as? [String: Any] else { throw URLError(.cannotParseResponse) }
        guard let challengeID = start["challenge_id"] as? String,
              let opts = start["options"] as? [String: Any],
              let rp = opts["rpId"] as? String, rp == rpID else {
            throw NSError(domain: "LaterBoxPasskey", code: 2,
                          userInfo: [NSLocalizedDescriptionKey: "Incorrect passkey relying-party domain."])
        }
        let ceremony = MacPasskeyCeremony(anchor: anchor)
        let credential = try await ceremony.authenticate(options: opts)
        guard let result = try await call("authentication/verify", body: [
            "challenge_id": challengeID, "credential": credential
        ]) as? [String: Any] else { throw URLError(.cannotParseResponse) }
        guard result["access_token"] is String else { throw URLError(.userAuthenticationRequired) }
        return try JSONSerialization.data(withJSONObject: result)
    }

    static func register(token: String, anchor: NSWindow) async throws {
        guard let start = try await call("registration/options", token: token) as? [String: Any] else { throw URLError(.cannotParseResponse) }
        guard let challengeID = start["challenge_id"] as? String,
              let opts = start["options"] as? [String: Any],
              let rp = opts["rp"] as? [String: Any],
              let rp = rp["id"] as? String, rp == rpID else {
            throw NSError(domain: "LaterBoxPasskey", code: 3,
                          userInfo: [NSLocalizedDescriptionKey: "Incorrect registration relying-party domain."])
        }
        let ceremony = MacPasskeyCeremony(anchor: anchor)
        let credential = try await ceremony.register(options: opts)
        _ = try await call("registration/verify", token: token, body: [
            "challenge_id": challengeID, "credential": credential
        ])
    }

    static func passkeys(token: String) async throws -> [[String: Any]] {
        let data = try await call("", token: token, method: "GET")
        if let entries = data as? [[String: Any]] { return entries }
        if let result = data as? [String: Any], let entries = result["passkeys"] as? [[String: Any]] { return entries }
        throw URLError(.cannotParseResponse)
    }
}

@MainActor
private final class MacPasskeyCeremony: NSObject,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    let anchor: NSWindow
    private var controller: ASAuthorizationController?
    private var continuation: CheckedContinuation<[String: Any], Error>?
    init(anchor: NSWindow) { self.anchor = anchor }
    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { anchor }

    private func perform(_ request: ASAuthorizationRequest) async throws -> [String: Any] {
        let auth = ASAuthorizationController(authorizationRequests: [request])
        auth.delegate = self
        auth.presentationContextProvider = self
        controller = auth
        return try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            auth.performRequests()
        }
    }
    func authenticate(options: [String: Any]) async throws -> [String: Any] {
        guard let challenge = options["challenge"] as? String else { throw URLError(.cannotParseResponse) }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: MacPasskeyService.rpID)
        return try await perform(provider.createCredentialAssertionRequest(challenge: try MacPasskeyService.decoded(challenge)))
    }
    func register(options: [String: Any]) async throws -> [String: Any] {
        guard let challenge = options["challenge"] as? String,
              let user = options["user"] as? [String: Any],
              let id = user["id"] as? String, let name = user["name"] as? String else {
            throw URLError(.cannotParseResponse)
        }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: MacPasskeyService.rpID)
        let request = provider.createCredentialRegistrationRequest(challenge: try MacPasskeyService.decoded(challenge),
                                                                     name: name, userID: try MacPasskeyService.decoded(id))
        if #available(macOS 14.4, *), let exclusions = options["excludeCredentials"] as? [[String: Any]] {
            request.excludedCredentials = exclusions.compactMap { value in
                guard let id = value["id"] as? String,
                      let data = try? MacPasskeyService.decoded(id) else { return nil }
                return ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: data)
            }
        }
        return try await perform(request)
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        if let assertion = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            let id = MacPasskeyService.encoded(assertion.credentialID)
            finish(.success([
                "id": id, "rawId": id, "type": "public-key",
                "response": [
                    "authenticatorData": MacPasskeyService.encoded(assertion.rawAuthenticatorData),
                    "clientDataJSON": MacPasskeyService.encoded(assertion.rawClientDataJSON),
                    "signature": MacPasskeyService.encoded(assertion.signature),
                    "userHandle": (assertion.userID.map { MacPasskeyService.encoded($0) } as Any?) ?? NSNull()
                ], "clientExtensionResults": [:] as [String: String]
            ]))
        } else if let registration = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration,
                  let attestation = registration.rawAttestationObject {
            let id = MacPasskeyService.encoded(registration.credentialID)
            finish(.success([
                "id": id, "rawId": id, "type": "public-key",
                "response": [
                    "attestationObject": MacPasskeyService.encoded(attestation),
                    "clientDataJSON": MacPasskeyService.encoded(registration.rawClientDataJSON)
                ], "clientExtensionResults": [:] as [String: String]
            ]))
        } else {
            finish(.failure(URLError(.cannotParseResponse)))
        }
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        finish(.failure(error))
    }
    private func finish(_ result: Result<[String: Any], Error>) {
        let current = continuation
        continuation = nil
        controller = nil
        current?.resume(with: result)
    }
}
