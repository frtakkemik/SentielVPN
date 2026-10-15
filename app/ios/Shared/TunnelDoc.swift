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
  /// AmneziaWG transport (ADR 0004); nil when the server offers none.
  var awg: Awg? = nil

  /// Obfuscation parameters (packet shaping, not keys). Mirrors AwgParams in provisioning.ts.
  struct Awg: Equatable {
    let port: Int
    let addresses: [String]
    let dns: [String]
    let probe: HostPort?
    let jc: Int, jmin: Int, jmax: Int
    let s1: Int, s2: Int, s3: Int, s4: Int
    let h1: String, h2: String, h3: String, h4: String
    var ipv4Address: String {
      addresses.map { String($0.split(separator: "/")[0]) }.first(where: TunnelDoc.isIPv4) ?? ""
    }
  }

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

    let awg = try parseAwg(o["awg"], usedPorts: [ep.port] + alt)

    return TunnelDoc(endpoint: ep, serverPublicKey: sk, clientPublicKey: ck, addresses: addrs,
                     ipv6Egress: egress, dns: dns, mtu: mtu, persistentKeepalive: keepalive, probe: probe,
                     altPorts: alt, awg: awg)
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
    if let a = awg {
      var j: [String: Any] = [
        "port": a.port, "addresses": a.addresses, "dns": a.dns, "jc": a.jc, "jmin": a.jmin, "jmax": a.jmax,
        "s1": a.s1, "s2": a.s2, "s3": a.s3, "s4": a.s4, "h1": a.h1, "h2": a.h2, "h3": a.h3, "h4": a.h4,
      ]
      if let p = a.probe { j["probe"] = p.endpointString }
      o["awg"] = j
    }
    let data = (try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])) ?? Data()
    return String(data: data, encoding: .utf8) ?? "{}"
  }

  static func parseHeaderRange(_ raw: Any?) -> ClosedRange<UInt64>? {
    guard let s = raw as? String,
          s.range(of: "^[0-9]{1,10}(-[0-9]{1,10})?$", options: .regularExpression) != nil
    else { return nil }
    let parts = s.split(separator: "-").compactMap { UInt64($0) }
    guard let lo = parts.first else { return nil }
    let hi = parts.count == 2 ? parts[1] : lo
    return lo >= 5 && hi <= 4_294_967_295 && lo <= hi ? lo...hi : nil
  }

  private static func parseAwg(_ raw: Any?, usedPorts: [Int]) throws -> Awg? {
    guard let raw, !(raw is NSNull) else { return nil }
    let bad = Invalid(issue: "BAD_AWG")
    guard let o = raw as? [String: Any] else { throw bad }
    func int(_ k: String, _ range: ClosedRange<Int>) throws -> Int {
      guard let n = o[k] as? NSNumber, !isBool(n), n.doubleValue == Double(n.intValue), range.contains(n.intValue)
      else { throw bad }
      return n.intValue
    }
    let port = try int("port", 1...65535)
    guard !usedPorts.contains(port) else { throw bad }
    guard let addrs = o["addresses"] as? [String], addrs.count == 2, addrs.allSatisfy(isHostCidr),
          addrs.filter({ isIPv4(String($0.split(separator: "/")[0])) }).count == 1,
          let dns = o["dns"] as? [String], (1...4).contains(dns.count), dns.allSatisfy({ isIPv4($0) || isIPv6($0) })
    else { throw bad }
    var probe: HostPort?
    if let p = o["probe"], !(p is NSNull) {
      guard let s = p as? String, let hp = parseHostPort(s), hp.kind == .ipv4, isPrivateIPv4(hp.host) else { throw bad }
      probe = hp
    }
    let jc = try int("jc", 0...16), jmin = try int("jmin", 0...1280)
    let jmax = try int("jmax", jmin...1280)
    let s1 = try int("s1", 0...512), s2 = try int("s2", 0...512), s3 = try int("s3", 0...512), s4 = try int("s4", 0...64)
    guard s1 + 56 != s2 else { throw bad }
    let hs = ["h1", "h2", "h3", "h4"].map { o[$0] }
    let ranges = try hs.map { r -> ClosedRange<UInt64> in
      guard let range = parseHeaderRange(r) else { throw bad }
      return range
    }.sorted { $0.lowerBound < $1.lowerBound }
    for i in 1..<ranges.count where ranges[i].lowerBound <= ranges[i - 1].upperBound { throw bad }
    return Awg(port: port, addresses: addrs, dns: dns, probe: probe, jc: jc, jmin: jmin, jmax: jmax,
               s1: s1, s2: s2, s3: s3, s4: s4,
               h1: hs[0] as! String, h2: hs[1] as! String, h3: hs[2] as! String, h4: hs[3] as! String)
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
