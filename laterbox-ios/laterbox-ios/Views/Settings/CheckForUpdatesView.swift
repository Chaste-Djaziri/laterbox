//
//  CheckForUpdatesView.swift
//  laterbox-ios
//
//  Created by Chaste Djaziri on 11.10.26.
//

import SwiftUI
import StoreKit

public struct CheckForUpdatesView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.openURL) private var openURL
    @State private var isChecking = false
    @State private var status: UpdateStatus = .idle
    @State private var lastCheckedDate: Date? = nil

    private enum UpdateStatus: Equatable {
        case idle
        case checking
        case upToDate
        case updateAvailable(version: String)
        case aheadOfStore
        case error(message: String)
    }

    @State private var latestRelease: AppStoreRelease?

    public init() {}

    public var body: some View {
        ZStack {
            InboxGrainBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(spacing: 20) {
                    // Header Visual Card
                    VStack(spacing: 12) {
                        ZStack {
                            Circle()
                                .fill(statusCircleColor)
                                .frame(width: 76, height: 76)
                            Image(systemName: statusIcon)
                                .font(.system(size: 34, weight: .bold))
                                .foregroundColor(statusIconColor)
                        }

                        VStack(spacing: 4) {
                            Text(statusTitle)
                                .font(.system(size: 22, weight: .bold))
                                .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))

                            Text(statusSubtitle)
                                .font(.subheadline)
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                .multilineTextAlignment(.center)
                                .padding(.horizontal, 16)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 26)
                    .padding(.horizontal, 18)
                    .settingsCard(for: colorScheme, cornerRadius: 22)

                    // Current Installation Details Card
                    VStack(alignment: .leading, spacing: 14) {
                        Text("Installed Version")
                            .font(.headline)
                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))

                        VStack(spacing: 12) {
                            HStack {
                                Text("Version")
                                    .font(.subheadline)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                Spacer()
                                Text(AppVersion.currentVersion)
                                    .font(.subheadline.weight(.semibold).monospaced())
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                            }

                            Divider().background(SettingsAppearance.border(for: colorScheme))

                            HStack {
                                Text("Build Number")
                                    .font(.subheadline)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                Spacer()
                                Text(AppVersion.currentBuild)
                                    .font(.subheadline.weight(.semibold).monospaced())
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                            }

                            Divider().background(SettingsAppearance.border(for: colorScheme))

                            HStack {
                                Text("Build Date")
                                    .font(.subheadline)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                Spacer()
                                Text(formattedBuildDate)
                                    .font(.caption.weight(.medium))
                                    .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                            }

                            Divider().background(SettingsAppearance.border(for: colorScheme))

                            HStack {
                                Text("Release Channel")
                                    .font(.subheadline)
                                    .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                Spacer()
                                HStack(spacing: 4) {
                                    Circle()
                                        .fill(Color.green)
                                        .frame(width: 7, height: 7)
                                    Text("Production")
                                        .font(.caption.weight(.semibold))
                                        .foregroundColor(SettingsAppearance.textPrimary(for: colorScheme))
                                }
                            }
                        }
                        .padding(16)
                        .background(
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .fill(SettingsAppearance.surface(for: colorScheme))
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .strokeBorder(SettingsAppearance.border(for: colorScheme), lineWidth: 1)
                        )
                    }

                    // Check for Updates Action
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Update Actions")
                            .font(.headline)
                            .foregroundStyle(SettingsAppearance.textPrimary(for: colorScheme))

                        if case .updateAvailable = status {
                            Button(action: {
                                LBHaptic.medium()
                                if let url = URL(string: "https://apps.apple.com/app/id6804139119") {
                                    openURL(url)
                                }
                            }) {
                                HStack(spacing: 8) {
                                    Image(systemName: "arrow.down.app.fill")
                                    Text("Download Update in App Store")
                                        .font(.headline.weight(.bold))
                                }
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .fill(AppTheme.darkSurface)
                                )
                            }
                            .buttonStyle(.plain)
                        }

                        Button(action: {
                            Task {
                                await performCheck()
                            }
                        }) {
                            HStack(spacing: 8) {
                                if isChecking {
                                    ProgressView()
                                        .tint(SettingsAppearance.textPrimary(for: colorScheme))
                                } else {
                                    Image(systemName: "arrow.triangle.2.circlepath")
                                        .font(.system(size: 15, weight: .bold))
                                }
                                Text(isChecking ? "Checking for updates…" : "Check for Updates Now")
                                    .font(.subheadline.weight(.bold))
                            }
                            .foregroundColor(SettingsAppearance.onAccent)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .fill(AppTheme.accent)
                            )
                        }
                        .buttonStyle(.plain)
                        .disabled(isChecking)

                        if let lastChecked = lastCheckedDate {
                            Text("Last successful check: \(lastChecked.formatted(date: .omitted, time: .shortened))")
                                .font(.caption2)
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                                .frame(maxWidth: .infinity, alignment: .center)
                        }
                    }

                    if let release = latestRelease {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Latest App Store Release")
                                .font(.headline)
                            Text("Version \(release.version)")
                                .font(.subheadline.weight(.semibold))
                            if let notes = release.releaseNotes, !notes.isEmpty {
                                Text(notes)
                                    .font(.subheadline)
                                    .foregroundStyle(SettingsAppearance.textSecondary(for: colorScheme))
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(16)
                        .settingsCard(for: colorScheme, cornerRadius: 18)
                    }

                    // Automatic Updates Note
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 6) {
                            Image(systemName: "info.circle")
                                .font(.caption)
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                            Text("Automatic App Store Updates")
                                .font(.caption.weight(.semibold))
                                .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme))
                        }
                        Text("To automatically receive LaterBox updates as soon as they are released, enable Automatic App Updates in iOS Settings > App Store.")
                            .font(.caption2)
                            .foregroundColor(SettingsAppearance.textSecondary(for: colorScheme).opacity(0.8))
                            .lineSpacing(2)
                    }
                    .padding(.horizontal, 4)
                    .padding(.top, 4)
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)
                .padding(.bottom, 32)
            }
        }
        .navigationTitle("Check for Updates")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if lastCheckedDate == nil {
                await performCheck()
            }
        }
    }

    // MARK: - Helpers

    private var statusTitle: String {
        switch status {
        case .idle:
            return "LaterBox \(AppVersion.currentVersion)"
        case .checking:
            return "Checking for Updates…"
        case .upToDate:
            return "LaterBox is Up to Date"
        case .updateAvailable(let version):
            return "Version \(version) Available"
        case .aheadOfStore:
            return "Newer Than App Store Release"
        case .error:
            return "Unable to Check for Updates"
        }
    }

    private var statusSubtitle: String {
        switch status {
        case .idle:
            return "Tap check now to check the App Store"
        case .checking:
            return "Checking the published App Store release…"
        case .upToDate:
            return "Your installed version matches the latest published version."
        case .updateAvailable(let version):
            return "Version \(version) is available in the App Store."
        case .aheadOfStore:
            return "This installed version is newer than the public App Store release."
        case .error(let message):
            return message
        }
    }

    private var statusIcon: String {
        switch status {
        case .idle:
            return "arrow.triangle.2.circlepath"
        case .checking:
            return "arrow.triangle.2.circlepath"
        case .upToDate:
            return "checkmark"
        case .updateAvailable:
            return "arrow.down.circle.fill"
        case .aheadOfStore:
            return "checkmark.circle"
        case .error:
            return "exclamationmark.circle"
        }
    }

    private var statusIconColor: Color {
        switch status {
        case .idle:
            return SettingsAppearance.textPrimary(for: colorScheme)
        case .checking:
            return SettingsAppearance.textPrimary(for: colorScheme)
        case .upToDate:
            return SettingsAppearance.textPrimary(for: colorScheme)
        case .updateAvailable:
            return Color.blue
        case .aheadOfStore:
            return SettingsAppearance.textPrimary(for: colorScheme)
        case .error:
            return .orange
        }
    }

    private var statusCircleColor: Color {
        switch status {
        case .idle, .checking, .upToDate, .aheadOfStore:
            return AppTheme.accent
        case .updateAvailable:
            return Color.blue.opacity(0.15)
        case .error:
            return Color.orange.opacity(0.12)
        }
    }

    private var formattedBuildDate: String {
        let iso = AppVersion.buildTime
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter.date(from: iso) {
            return date.formatted(date: .abbreviated, time: .shortened)
        }
        return iso.prefix(10).description
    }

    @MainActor
    private func performCheck() async {
        guard !isChecking else { return }
        isChecking = true
        status = .checking
        defer { isChecking = false }
        LBHaptic.light()
        do {
            let release = try await AppStoreUpdate.fetch()
            let comparison = try AppStoreUpdate.compare(AppVersion.currentVersion, release.version)
            latestRelease = release
            lastCheckedDate = Date()
            switch comparison {
            case .orderedAscending:
                status = .updateAvailable(version: release.version)
                LBHaptic.medium()
            case .orderedSame:
                status = .upToDate
                LBHaptic.success()
            case .orderedDescending:
                status = .aheadOfStore
            }
        } catch {
            if Task.isCancelled {
                status = .idle
            } else {
                status = .error(message: "Could not verify the latest App Store version. \(error.localizedDescription) Try again.")
                LBHaptic.warning()
            }
        }
    }
}

struct AppStoreRelease: Decodable {
    let trackId: Int
    let bundleId: String
    let version: String
    let releaseNotes: String?
}

enum AppStoreUpdate {
    static let appID = 6804139119

    private struct Lookup: Decodable {
        let results: [AppStoreRelease]
    }

    enum CheckError: LocalizedError {
        case invalidVersion, invalidResponse, unavailable, unknownStorefront
        var errorDescription: String? {
            switch self {
            case .invalidVersion: return "Invalid version metadata."
            case .invalidResponse: return "Unexpected App Store response."
            case .unavailable: return "LaterBox was not found in this App Store region."
            case .unknownStorefront: return "Unable to determine the App Store region."
            }
        }
    }

    static func compare(_ lhs: String, _ rhs: String) throws -> ComparisonResult {
        func components(_ value: String) throws -> [Int] {
            let parts = value.split(separator: ".", omittingEmptySubsequences: false)
            let numbers = parts.compactMap { Int($0) }
            guard !parts.isEmpty, numbers.count == parts.count,
                  parts.allSatisfy({ !$0.isEmpty && $0.allSatisfy { $0.isASCII && $0.isNumber } }) else {
                throw CheckError.invalidVersion
            }
            return numbers
        }
        let a = try components(lhs), b = try components(rhs)
        for i in 0..<max(a.count, b.count) {
            let x = i < a.count ? a[i] : 0
            let y = i < b.count ? b[i] : 0
            if x < y { return .orderedAscending }
            if x > y { return .orderedDescending }
        }
        return .orderedSame
    }

    // StoreKit uses alpha-3, whereas the public lookup uses alpha-2.
    static func regionCode(_ code: String) -> String? {
        let upper = code.uppercased()
        let pairs = "ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ATAAQ ATFTF ATGAG AUSAU AUTAT AZEAZ BDIBI BELBE BENBJ BESBQ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL BLRBY BLZBZ BMUBM BOLBO BRABR BRBBB BRNBN BTNBT BVTBV BWABW CAFCF CANCA CCKCC CHECH CHLCL CHNCN CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW CXRCX CYMKY CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESHEH ESPES ESTEE ETHET FINFI FJIFJ FLKFK FRAFR FROFO FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GIBGI GINGN GLPGP GMBGM GNBGW GNQGQ GRCGR GRDGD GRLGL GTMGT GUFGF GUMGU GUYGY HKGHK HMDHM HNDHN HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ISRIL ITAIT JAMJM JEYJE JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LIELI LKALK LSOLS LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN MNPMP MOZMZ MRTMR MSRMS MTQMQ MUSMU MWIMW MYSMY MYTYT NAMNA NCLNC NERNE NFKNF NGANG NICNI NIUNU NLDNL NORNO NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PCNPN PERPE PHLPH PLWPW PNGPG POLPL PRIPR PRKKP PRTPT PRYPY PSEPS PYFPF QATQA REURE ROURO RUSRU RWARW SAUSA SDNSD SENSN SGPSG SGSGS SHNSH SJMSJ SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR SVKSK SVNSI SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ TKLTK TKMTM TLSTL TONTO TTOTT TUNTN TURTR TUVTV TWNTW TZATZ UGAUG UKRUA UMIUM URYUY USAUS UZBUZ VATVA VCTVC VENVE VGBVG VIRVI VNMVN VUTVU WLFWF WSMWS YEMYE ZAFZA ZMBZM ZWEZW XKXXK"
        return pairs.split(separator: " ").first {
            upper.count == 3 ? $0.prefix(3) == upper : $0.suffix(2) == upper
        }.map { String($0.suffix(2)).lowercased() }
    }

    static func decodeRelease(_ data: Data) throws -> AppStoreRelease {
        let lookup = try JSONDecoder().decode(Lookup.self, from: data)
        guard let release = lookup.results.first(where: {
            $0.trackId == appID && $0.bundleId == "pro.micorp.laterbox"
        }) else { throw CheckError.unavailable }
        _ = try compare(release.version, release.version)
        return release
    }

    static func fetch() async throws -> AppStoreRelease {
        let storefront = await Storefront.current
        guard let country = regionCode(storefront?.countryCode ?? Locale.current.region?.identifier ?? "") else {
            throw CheckError.unknownStorefront
        }
        var components = URLComponents(string: "https://itunes.apple.com/lookup")!
        components.queryItems = [
            URLQueryItem(name: "id", value: String(appID)),
            URLQueryItem(name: "country", value: country),
            URLQueryItem(name: "entity", value: "software")
        ]
        guard let url = components.url else { throw CheckError.invalidResponse }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        request.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        let (data, response) = try await URLSession.shared.data(for: request)
        try Task.checkCancellation()
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else { throw CheckError.invalidResponse }
        return try decodeRelease(data)
    }
}
