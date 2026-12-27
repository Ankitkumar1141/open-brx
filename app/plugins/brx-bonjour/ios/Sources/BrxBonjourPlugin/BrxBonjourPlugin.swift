import Foundation
import UIKit
import Capacitor

/**
 * The iOS half of `ZeroConf.watch` (F728). capacitor-zeroconf ships only a podspec, so Swift Package Manager
 * leaves it out of the app. This plugin takes its JS name, `ZeroConf`, and gives the same result shape, so the
 * app's one discovery path (transport/mclink.js) serves both platforms. Android still uses capacitor-zeroconf.
 *
 * The browse is also what makes iOS ask for Local Network access (NSBonjourServices, ios-setup.sh).
 * It starts again each time the app becomes active: after the player answers that prompt, and after a suspend.
 */
@objc(BrxBonjourPlugin)
public class BrxBonjourPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BrxBonjourPlugin"
    public let jsName = "ZeroConf"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "watch", returnType: CAPPluginReturnCallback)
    ]

    // Main queue only: NetService and NetServiceBrowser deliver on the run loop that started them.
    private var browsers: [String: Browser] = [:]

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(restart),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    deinit { NotificationCenter.default.removeObserver(self) }

    @objc private func restart() {
        DispatchQueue.main.async { self.browsers.values.forEach { $0.start() } }
    }

    @objc func watch(_ call: CAPPluginCall) {
        guard let type = call.getString("type"), let domain = call.getString("domain") else {
            call.reject("type and domain required")
            return
        }
        call.keepAlive = true
        DispatchQueue.main.async {
            let key = type + domain
            if let old = self.browsers[key] {
                old.stop()
                self.bridge?.releaseCall(old.call)
            }
            let browser = Browser(type: type, domain: domain, call: call)
            self.browsers[key] = browser
            browser.start()
        }
    }
}

private final class Browser: NSObject, NetServiceBrowserDelegate, NetServiceDelegate {
    let call: CAPPluginCall
    private let type: String
    private let domain: String
    private var browser: NetServiceBrowser?
    private var services: [NetService] = []   // a NetService must be held until it resolves

    init(type: String, domain: String, call: CAPPluginCall) {
        self.type = type
        self.domain = domain
        self.call = call
    }

    func start() {
        stop()
        let next = NetServiceBrowser()
        next.delegate = self
        browser = next
        next.searchForServices(ofType: type, inDomain: domain)
    }

    func stop() {
        browser?.delegate = nil
        browser?.stop()
        browser = nil
        services.forEach { $0.delegate = nil; $0.stop() }
        services = []
    }

    func netServiceBrowser(_ browser: NetServiceBrowser, didNotSearch errorDict: [String: NSNumber]) {
        call.reject("Bonjour browse failed (\(errorDict[NetService.errorCode]?.intValue ?? 0))")
    }

    func netServiceBrowser(_ browser: NetServiceBrowser, didFind service: NetService, moreComing: Bool) {
        services.append(service)
        service.delegate = self
        send("added", service)
        service.resolve(withTimeout: 10)
    }

    func netServiceBrowser(_ browser: NetServiceBrowser, didRemove service: NetService, moreComing: Bool) {
        services.removeAll { $0 == service }
        send("removed", service)
    }

    func netServiceDidResolveAddress(_ service: NetService) {
        send("resolved", service)
    }

    private func send(_ action: String, _ service: NetService) {
        let addresses = service.addresses ?? []
        call.resolve(["action": action, "service": [
            "domain": service.domain,
            "type": service.type,
            "name": service.name,
            "port": service.port,
            "hostname": service.hostName ?? "",
            "ipv4Addresses": addresses.compactMap { numericHost($0, family: AF_INET) },
            "ipv6Addresses": addresses.compactMap { numericHost($0, family: AF_INET6) },
            "txtRecord": txtRecord(service.txtRecordData())
        ] as [String: Any]])
    }

    private func numericHost(_ address: Data, family: Int32) -> String? {
        address.withUnsafeBytes { raw -> String? in
            guard let socket = raw.baseAddress?.assumingMemoryBound(to: sockaddr.self),
                  Int32(socket.pointee.sa_family) == family else { return nil }
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(socket, socklen_t(address.count), &host, socklen_t(host.count),
                              nil, 0, NI_NUMERICHOST) == 0 else { return nil }
            return String(cString: host)
        }
    }

    // Not NetService.dictionary(fromTXTRecord:): a key with no "=" comes back as NSNull, which traps in Swift.
    private func txtRecord(_ data: Data?) -> [String: String] {
        var result: [String: String] = [:]
        var rest = data ?? Data()
        while let length = rest.popFirst() {
            guard let entry = String(data: rest.prefix(Int(length)), encoding: .utf8) else { break }
            rest = rest.dropFirst(Int(length))
            let pair = entry.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
            if let key = pair.first, !key.isEmpty { result[String(key)] = pair.count > 1 ? String(pair[1]) : "" }
        }
        return result
    }
}
