// laterbox-ios/LaterBoxMac/MacAppUpdateCard.swift
import SwiftUI
import AppKit
import StoreKit

struct MacAppUpdateCard: View {
    @State private var status: Status = .idle
    @State private var release: MacAppStoreRelease?
    @State private var lastChecked: Date?
    @State private var checking = false

    private enum Status {
        case idle, checking, current, available, ahead, unpublished, incompatible(String), unknownInstalled, failed(String)

        var title: String {
            switch self {
            case .idle: return "Check for updates"
            case .checking: return "Checking for updates…"
            case .current: return "LaterBox is up to date"
            case .available: return "New version available"
            case .ahead: return "Newer than App Store release"
            case .unpublished: return "Mac release unavailable"
            case .incompatible: return "macOS update required"
            case .unknownInstalled: return "Installed version unknown"
            case .failed: return "Unable to check for updates"
            }
        }

        var symbol: String {
            switch self {
            case .current, .ahead: return "checkmark.circle"
            case .available: return "arrow.down.circle"
            case .failed, .unpublished, .incompatible, .unknownInstalled: return "exclamationmark.circle"
            default: return "arrow.triangle.2.circlepath"
            }
        }

        var color: Color {
            switch self {
            case .current, .ahead: return .green
            case .available: return .blue
            case .failed, .unpublished, .incompatible, .unknownInstalled: return .orange
            default: return .secondary
            }
        }
    }

    private var installedVersion: String? {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
    }

    private var installedBuild: String? {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String
    }

    private var detail: String {
        switch status {
        case .idle: return "Compare your installed version with the public Mac App Store release."
        case .checking: return "Requesting the latest native macOS release from Apple."
        case .current: return "Your installed version matches the latest published macOS version."
        case .available: return "Version \(release?.version ?? "") is published in the Mac App Store."
        case .ahead: return "Your installed version is newer than the public macOS release."
        case .unpublished: return "No native macOS release was returned for your App Store region. iOS releases are not used to check Mac updates."
        case .incompatible(let minimum): return "Version \(release?.version ?? "") requires macOS \(minimum) or newer."
        case .unknownInstalled: return "This build has no valid marketing version to compare."
        case .failed(let message): return message
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: status.symbol)
                    .font(.system(size: 24, weight: .medium))
                    .foregroundStyle(status.color)
                    .frame(width: 32)
                VStack(alignment: .leading, spacing: 5) {
                    Text(status.title).font(.system(size: 14, weight: .bold))
                    Text(detail).font(.system(size: 12)).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 8)
                Button {
                    Task { await check() }
                } label: {
                    HStack(spacing: 6) {
                        if checking { ProgressView().controlSize(.small) }
                        Text(checking ? "Checking…" : "Check for updates")
                    }
                }
                .buttonStyle(.bordered)
                .disabled(checking)
                .accessibilityIdentifier("mac.settings.checkForAppUpdates")
            }
            HStack {
                Text("Installed version: \(installedVersion ?? "Unknown")")
                if let installedBuild { Text("Build \(installedBuild)") }
                Spacer()
                if let release { Text("Latest Mac release: \(release.version)") }
            }
            .font(.system(size: 11, weight: .medium))
            .foregroundStyle(.secondary)

            if case .available = status {
                Button("Open Mac App Store") {
                    if let url = URL(string: "macappstore://itunes.apple.com/app/id6804139119"),
                       NSWorkspace.shared.open(url) { return }
                    if let fallback = URL(string: "https://apps.apple.com/app/id6804139119?platform=mac") {
                        NSWorkspace.shared.open(fallback)
                    }
                }
                .buttonStyle(.borderedProminent)
            }
            if let release, let notes = release.releaseNotes, !notes.isEmpty {
                Divider()
                Text("Latest Mac release notes").font(.system(size: 12, weight: .semibold))
                Text(notes)
                    .font(.system(size: 12))
                    .foregroundStyle(.secondary)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let lastChecked {
                Text("Last successful lookup: \(lastChecked.formatted(date: .abbreviated, time: .shortened))")
                    .font(.system(size: 11)).foregroundStyle(.secondary)
            }
            Text("Mac App Store installations are updated by the App Store. Enable automatic updates in App Store settings.")
                .font(.system(size: 11)).foregroundStyle(.secondary)
        }
        .task { await check() }
    }

    @MainActor
    private func check() async {
        guard !checking else { return }
        checking = true
        status = .checking
        release = nil
        defer { checking = false }
        do {
            let latest = try await MacAppStoreUpdate.fetch()
            release = latest
            lastChecked = Date()
            guard let installedVersion,
                  let comparison = try? MacAppStoreUpdate.compare(installedVersion, latest.version) else {
                status = .unknownInstalled
                return
            }
            switch comparison {
            case .orderedAscending:
                let os = ProcessInfo.processInfo.operatingSystemVersion
                let currentOS = "\(os.majorVersion).\(os.minorVersion).\(os.patchVersion)"
                if let minimum = latest.minimumOsVersion, !minimum.isEmpty,
                   try MacAppStoreUpdate.compare(currentOS, minimum) == .orderedAscending {
                    status = .incompatible(minimum)
                } else {
                    status = .available
                }
            case .orderedSame: status = .current
            case .orderedDescending: status = .ahead
            }
        } catch MacAppStoreUpdate.CheckError.unavailable {
            lastChecked = Date()
            status = .unpublished
        } catch {
            status = Task.isCancelled ? .idle : .failed(error.localizedDescription)
        }
    }
}

struct MacAppStoreRelease: Decodable {
    let trackId: Int
    let bundleId: String
    let version: String
    let releaseNotes: String?
    let kind: String?
    let minimumOsVersion: String?
}

enum MacAppStoreUpdate {
    static let appID = 6804139119

    private struct Lookup: Decodable {
        let results: [MacAppStoreRelease]
    }

    enum CheckError: LocalizedError {
        case invalidVersion, invalidResponse, unavailable, unknownStorefront
        var errorDescription: String? {
            switch self {
            case .invalidVersion: return "Invalid version metadata."
            case .invalidResponse: return "Unexpected App Store response."
            case .unavailable: return "No native Mac release was returned for this App Store region."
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

    static func decodeRelease(_ data: Data) throws -> MacAppStoreRelease {
        let lookup = try JSONDecoder().decode(Lookup.self, from: data)
        guard let release = lookup.results.first(where: {
            $0.trackId == appID && $0.bundleId == "pro.micorp.laterbox" && $0.kind == "mac-software"
        }) else { throw CheckError.unavailable }
        _ = try compare(release.version, release.version)
        return release
    }

    static func fetch() async throws -> MacAppStoreRelease {
        let storefront = await Storefront.current
        guard let country = regionCode(storefront?.countryCode ?? Locale.current.region?.identifier ?? "") else {
            throw CheckError.unknownStorefront
        }
        var components = URLComponents(string: "https://itunes.apple.com/lookup")!
        components.queryItems = [
            URLQueryItem(name: "id", value: String(appID)),
            URLQueryItem(name: "country", value: country),
            URLQueryItem(name: "entity", value: "macSoftware")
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
