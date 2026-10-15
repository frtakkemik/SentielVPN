import Foundation

/// Server provisioning document v1 — Swift mirror of `src/vpn/provisioning.ts`
/// and `Provisioning.kt`. Compiled into BOTH the app and the packet-tunnel
/// extension; the extension re-validates before building a WireGuard config.
///
/// AllowedIPs are intentionally not part of the document: the client always
/// routes 0.0.0.0/0 and ::/0. Never performs DNS lookups.
struct TunnelDoc: Equatable {
  struct HostPort: Equatable {
    enum Kind { case ipv4, ipv6, hostname }
    let host: String
    let port: Int
    let kind: Kind
    var endpointString: String { kind == .ipv6 ? "[\(host)]:\(port)" : "\(host):\(port)" }
  }

  static let maxBytes = 4096
  static let mtuRange = 1280...1420

  let endpoint: HostPort
  let serverPublicKey: String
  let clientPublicKey: String
  let addresses: [String]
  let ipv6Egress: Bool
  let dns: [String]
  let mtu: Int
  let persistentKeepalive: Int
  let probe: HostPort?
  /// Extra UDP ports on the same host that the server redirects to WireGuard.
  var altPorts: [Int] = []

  var ipv4Address: String {
    addresses.map { String($0.split(separator: "/")[0]) }.first(where: TunnelDoc.isIPv4) ?? ""
  }

  struct Invalid: Error { let issue: String }

  static func parse(_ text: String, expectedClientPublicKey: String) throws -> TunnelDoc {
    // UTF-16 code units, matching the TS (string.length) and Kotlin (String.length) limits.
    guard text.utf16.count <= maxBytes else { throw Invalid(issue: "TOO_LARGE") }
    guard let data = text.data(using: .utf8),
          let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    else { throw Invalid(issue: "NOT_JSON") }

    guard let v = o["v"] as? NSNumber, !isBool(v), v.intValue == 1, v.doubleValue == 1 else {
      throw Invalid(issue: "UNSUPPORTED_VERSION")
    }
    guard let ep = (o["endpoint"] as? String).flatMap(parseHostPort) else { throw Invalid(issue: "BAD_ENDPOINT") }
    guard let sk = o["serverPublicKey"] as? String, isWireGuardKey(sk) else { throw Invalid(issue: "BAD_SERVER_KEY") }
    guard let ck = o["clientPublicKey"] as? String, isWireGuardKey(ck) else { throw Invalid(issue: "BAD_CLIENT_KEY") }
    guard ck == expectedClientPublicKey else { throw Invalid(issue: "CLIENT_KEY_MISMATCH") }

    // One IPv4 /32 and one IPv6 /128 — the IPv6 address makes iOS route ::/0 into the tunnel.
    guard let addrs = o["addresses"] as? [String], addrs.count == 2, addrs.allSatisfy(isHostCidr),
          addrs.filter({ isIPv4(String($0.split(separator: "/")[0])) }).count == 1
    else { throw Invalid(issue: "BAD_ADDRESSES") }

    var egress = false
    if let raw = o["ipv6Egress"] {
      guard let n = raw as? NSNumber, isBool(n) else { throw Invalid(issue: "BAD_ADDRESSES") }
      egress = n.boolValue
    }

    guard let dns = o["dns"] as? [String], (1...4).contains(dns.count),
          dns.allSatisfy({ isIPv4($0) || isIPv6($0) })
    else { throw Invalid(issue: "BAD_DNS") }

    let mtu = try intField(o, "mtu", default: 1280, issue: "BAD_MTU")
    guard mtuRange.contains(mtu) else { throw Invalid(issue: "BAD_MTU") }
    let keepalive = try intField(o, "persistentKeepalive", default: 25, issue: "BAD_KEEPALIVE")
    guard (0...120).contains(keepalive) else { throw Invalid(issue: "BAD_KEEPALIVE") }

    var probe: HostPort?
    if let raw = o["probe"], !(raw is NSNull) {
      guard let s = raw as? String, let p = parseHostPort(s), p.kind == .ipv4, isPrivateIPv4(p.host) else {
        throw Invalid(issue: "BAD_PROBE")
      }
      probe = p
    }

    var alt: [Int] = []
    if let raw = o["altPorts"] {
      guard let arr = raw as? [NSNumber], arr.count <= 3,
            arr.allSatisfy({ !isBool($0) && $0.doubleValue == Double($0.intValue) && (1...65535).contains($0.intValue) && $0.intValue != ep.port }),
            Set(arr.map(.intValue)).count == arr.count
      else { throw Invalid(issue: "BAD_ALT_PORTS") }
      alt = arr.map(.intValue)
    }

    return TunnelDoc(endpoint: ep, serverPublicKey: sk, clientPublicKey: ck, addresses: addrs,
                     ipv6Egress: egress, dns: dns, mtu: mtu, persistentKeepalive: keepalive, probe: probe,
                     altPorts: alt)
  }

  /// Canonical JSON for storage / providerConfiguration (re-validated on every load).
  func toJSONString() -> String {
    var o: [String: Any] = [
      "v": 1, "endpoint": endpoint.endpointString, "serverPublicKey": serverPublicKey,
      "clientPublicKey": clientPublicKey, "addresses": addresses, "ipv6Egress": ipv6Egress,
      "dns": dns, "mtu": mtu, "persistentKeepalive": persistentKeepalive,
    ]
    if let probe { o["probe"] = probe.endpointString }
    if !altPorts.isEmpty { o["altPorts"] = altPorts }
    let data = (try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])) ?? Data()
    return String(data: data, encoding: .utf8) ?? "{}"
  }

  // MARK: - primitives

  private static func isBool(_ n: NSNumber) -> Bool { CFGetTypeID(n) == CFBooleanGetTypeID() }

  private static func intField(_ o: [String: Any], _ key: String, default d: Int, issue: String) throws -> Int {
    guard let raw = o[key] else { return d }
    guard let n = raw as? NSNumber, !isBool(n), n.doubleValue == Double(n.intValue) else { throw Invalid(issue: issue) }
    return n.intValue
  }

  static func isIPv4(_ s: String) -> Bool {
    let parts = s.split(separator: ".", omittingEmptySubsequences: false)
    return parts.count == 4 && parts.allSatisfy { p in
      guard (1...3).contains(p.count), p.allSatisfy(\.isASCII), p.allSatisfy(\.isNumber),
            !(p.count > 1 && p.first == "0"), let n = Int(p) else { return false }
      return n <= 255
    }
  }

  static func isIPv6(_ s: String) -> Bool {
    // ASCII only: Character.isHexDigit also accepts fullwidth forms, which TS/Kotlin reject.
    guard (2...39).contains(s.count), s.allSatisfy({ $0.isASCII && ($0.isHexDigit || $0 == ":") }) else { return false }
    let halves = s.components(separatedBy: "::")
    guard halves.count <= 2 else { return false }
    func groups(_ p: String) -> [Substring] { p.isEmpty ? [] : p.split(separator: ":", omittingEmptySubsequences: false) }
    let all = groups(halves[0]) + (halves.count == 2 ? groups(halves[1]) : [])
    guard all.allSatisfy({ (1...4).contains($0.count) }) else { return false }
    return halves.count == 2 ? all.count < 8 : all.count == 8
  }

  static func isHostname(_ s: String) -> Bool {
    guard (1...253).contains(s.count) else { return false }
    return s.split(separator: ".", omittingEmptySubsequences: false).allSatisfy { label in
      guard (1...63).contains(label.count), label.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") })
      else { return false }
      return label.first != "-" && label.last != "-"
    }
  }

  static func isWireGuardKey(_ s: String) -> Bool {
    s.range(of: "^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$", options: .regularExpression) != nil
  }

  static func parseHostPort(_ s: String) -> HostPort? {
    var host: String
    var portStr: String
    if s.hasPrefix("[") {
      guard let close = s.firstIndex(of: "]"), s[s.index(after: close)...].hasPrefix(":") else { return nil }
      host = String(s[s.index(after: s.startIndex)..<close])
      portStr = String(s[s.index(close, offsetBy: 2)...])
      guard isIPv6(host) else { return nil }
    } else {
      let parts = s.split(separator: ":", omittingEmptySubsequences: false)
      guard parts.count == 2 else { return nil }
      host = String(parts[0])
      portStr = String(parts[1])
    }
    guard (1...5).contains(portStr.count), portStr.allSatisfy({ $0.isASCII && $0.isNumber }),
          let port = Int(portStr), (1...65535).contains(port) else { return nil }
    if isIPv6(host) { return HostPort(host: host, port: port, kind: .ipv6) }
    if isIPv4(host) { return HostPort(host: host, port: port, kind: .ipv4) }
    return isHostname(host) ? HostPort(host: host, port: port, kind: .hostname) : nil
  }

  static func isHostCidr(_ s: String) -> Bool {
    let parts = s.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
    guard parts.count == 2 else { return false }
    return (isIPv4(parts[0]) && parts[1] == "32") || (isIPv6(parts[0]) && parts[1] == "128")
  }

  static func isPrivateIPv4(_ s: String) -> Bool {
    guard isIPv4(s) else { return false }
    let n = s.split(separator: ".").compactMap { Int($0) }
    return n[0] == 10 || (n[0] == 172 && (16...31).contains(n[1])) || (n[0] == 192 && n[1] == 168)
  }
}
