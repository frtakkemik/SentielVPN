import CryptoKit
import Foundation
import Security

/// Sends this device's PUBLIC key to the server's enrollment service with a one-time invite
/// (server/sentinel-enroll.py) and returns the provisioning JSON. Mirrors Enroller.kt.
///
/// Trust: the certificate is self-signed; the only anchor is the SHA-256 of its
/// SubjectPublicKeyInfo from the invite. The system's hostname check is kept (the server
/// names its address in the SAN), the CA check is replaced by the pin. TLS 1.3 only.
/// UNVERIFIED on device until the first macOS build (docs/IOS_SETUP.md).
final class Enroller: NSObject, URLSessionDelegate {
  enum Failure: String, Error {
    case rejected = "ENROLL_REJECTED"
    case unreachable = "ENROLL_UNREACHABLE"
    case pinMismatch = "ENROLL_PIN_MISMATCH"
    case invalid = "INVALID_CONFIG"
  }

  private let pin: Data
  private var pinFailed = false

  private init(pin: Data) { self.pin = pin }

  /// DER prefix that turns a raw uncompressed P-256 point (SecKeyCopyExternalRepresentation)
  /// into a SubjectPublicKeyInfo, so the hash matches `openssl ... | openssl dgst -sha256`.
  private static let p256SpkiHeader = Data([
    0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
    0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
  ])

  func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                  completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
    guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
          let trust = challenge.protectionSpace.serverTrust else {
      completionHandler(.cancelAuthenticationChallenge, nil)
      return
    }
    guard let chain = SecTrustCopyCertificateChain(trust) as? [SecCertificate], let leaf = chain.first,
          let key = SecCertificateCopyKey(leaf),
          let raw = SecKeyCopyExternalRepresentation(key, nil) as Data?, raw.count == 65 else {
      pinFailed = true
      completionHandler(.cancelAuthenticationChallenge, nil)
      return
    }
    let spkiHash = Data(SHA256.hash(data: Self.p256SpkiHeader + raw))
    guard spkiHash == pin else {
      pinFailed = true
      completionHandler(.cancelAuthenticationChallenge, nil)
      return
    }
    // The pinned leaf becomes the only anchor; evaluation then still checks the hostname
    // (SAN) and the validity period, exactly as for a CA-issued certificate.
    SecTrustSetPolicies(trust, SecPolicyCreateSSL(true, challenge.protectionSpace.host as CFString))
    SecTrustSetAnchorCertificates(trust, [leaf] as CFArray)
    SecTrustSetAnchorCertificatesOnly(trust, true)
    guard SecTrustEvaluateWithError(trust, nil) else {
      pinFailed = true
      completionHandler(.cancelAuthenticationChallenge, nil)
      return
    }
    completionHandler(.useCredential, URLCredential(trust: trust))
  }

  static func enroll(_ invite: Invite, clientPublicKey: String, done: @escaping (Result<String, Failure>) -> Void) {
    guard let url = URL(string: "https://\(invite.enroll.endpointString)/v1/enroll") else {
      return done(.failure(.invalid))
    }
    let delegate = Enroller(pin: invite.pinSha256)
    let config = URLSessionConfiguration.ephemeral
    config.tlsMinimumSupportedProtocolVersion = .TLSv13
    config.timeoutIntervalForRequest = 30
    config.urlCache = nil
    let session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try? JSONSerialization.data(withJSONObject: [
      "v": 1, "token": invite.token, "clientPublicKey": clientPublicKey,
    ])
    session.dataTask(with: req) { data, response, error in
      session.finishTasksAndInvalidate()
      if error != nil { return done(.failure(delegate.pinFailed ? .pinMismatch : .unreachable)) }
      guard let http = response as? HTTPURLResponse else { return done(.failure(.unreachable)) }
      if http.statusCode == 403 { return done(.failure(.rejected)) }
      guard http.statusCode == 200, let data, data.count <= 8 * 1024,
            let text = String(data: data, encoding: .utf8) else { return done(.failure(.unreachable)) }
      done(.success(text))
    }.resume()
  }
}
