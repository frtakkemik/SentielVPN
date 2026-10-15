import Foundation

/// One-time invite from `sentinel-peer invite` (mirrors src/vpn/invite.ts and Invite.kt).
/// Carries a secret (the token) but no key material; the pin is the only trust anchor.
struct Invite {
  static let maxBytes = 1024

  let name: String
  let enroll: TunnelDoc.HostPort
  /// Raw 32-byte SHA-256 of the enrollment certificate's SubjectPublicKeyInfo.
  let pinSha256: Data
  let serverPublicKey: String
  let token: String

  private static let nameRe = try! NSRegularExpression(pattern: "^[a-z0-9-]{1,24}$")
  private static let pinRe = try! NSRegularExpression(pattern: "^sha256/([A-Za-z0-9+/]{43}=)$")
  private static let tokenRe = try! NSRegularExpression(pattern: "^[A-Za-z0-9_-]{43}$")

  private static func full(_ re: NSRegularExpression, _ s: String) -> NSTextCheckingResult? {
    re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)).flatMap { m in
      m.range.length == (s as NSString).length ? m : nil
    }
  }

  static func parse(_ text: String) -> Invite? {
    guard text.utf8.count <= maxBytes, let data = text.data(using: .utf8),
          let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return nil }
    guard (o["v"] as? NSNumber)?.intValue == 1, (o["v"] as? Bool) == nil, o["type"] as? String == "invite",
          let name = o["name"] as? String, full(nameRe, name) != nil,
          let enrollStr = o["enroll"] as? String, let enroll = TunnelDoc.parseHostPort(enrollStr),
          let pinStr = o["pin"] as? String, let m = full(pinRe, pinStr),
          let r = Range(m.range(at: 1), in: pinStr), let pin = Data(base64Encoded: String(pinStr[r])), pin.count == 32,
          let server = o["serverPublicKey"] as? String, TunnelDoc.isWireGuardKey(server),
          let token = o["token"] as? String, full(tokenRe, token) != nil
    else { return nil }
    return Invite(name: name, enroll: enroll, pinSha256: pin, serverPublicKey: server, token: token)
  }

  static func looksLikeInvite(_ text: String) -> Bool {
    guard let data = text.data(using: .utf8),
          let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return false }
    return o["type"] as? String == "invite"
  }

  /// The enrolled document must be for the invited server: same key, same host.
  func matches(_ doc: TunnelDoc) -> Bool {
    doc.serverPublicKey == serverPublicKey && doc.endpoint.host.lowercased() == enroll.host.lowercased()
  }
}
