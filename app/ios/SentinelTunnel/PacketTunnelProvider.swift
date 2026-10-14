import Foundation
import NetworkExtension
import WireGuardKit

/// Packet tunnel extension. Runs in its own process under a strict memory limit:
/// no React Native, no large dependencies — only WireGuardKit (wireguard-go).
///
/// Configuration arrives from the app via `providerConfiguration` (public data:
/// the validated provisioning document) and `passwordReference` (a persistent
/// keychain reference to the private key in the shared access group). The
/// private key is never placed in providerConfiguration, which the system
/// stores in VPN preferences.
final class PacketTunnelProvider: NEPacketTunnelProvider {
  private lazy var adapter = WireGuardAdapter(with: self) { _, _ in
    // wireguard-go log lines are dropped on purpose: they can contain endpoint
    // and peer details and there is no consented log sink in this release.
  }

  override func startTunnel(options: [String: NSObject]?, completionHandler: @escaping (Error?) -> Void) {
    let config: TunnelConfiguration
    do {
      config = try makeConfiguration()
    } catch {
      completionHandler(error)
      return
    }
    adapter.start(tunnelConfiguration: config) { adapterError in
      completionHandler(adapterError.map { _ in TunnelError.startFailed })
    }
  }

  override func stopTunnel(with reason: NEProviderStopReason, completionHandler: @escaping () -> Void) {
    adapter.stop { _ in completionHandler() }
  }

  /// App → extension messages. Only "stats" is supported; it returns counters and
  /// the last handshake time parsed from the UAPI runtime config (no keys returned).
  override func handleAppMessage(_ messageData: Data, completionHandler: ((Data?) -> Void)?) {
    guard String(data: messageData, encoding: .utf8) == "stats" else {
      completionHandler?(nil)
      return
    }
    adapter.getRuntimeConfiguration { uapi in
      completionHandler?(Self.stats(fromUAPI: uapi ?? ""))
    }
  }

  private func makeConfiguration() throws -> TunnelConfiguration {
    guard let proto = protocolConfiguration as? NETunnelProviderProtocol,
          let docJSON = proto.providerConfiguration?["doc"] as? String,
          let clientPublicKey = proto.providerConfiguration?["clientPublicKey"] as? String,
          let keyRef = proto.passwordReference
    else { throw TunnelError.missingConfiguration }

    let doc = try TunnelDoc.parse(docJSON, expectedClientPublicKey: clientPublicKey)
    guard let privateKeyB64 = SharedKeychain.readPrivateKey(persistentRef: keyRef),
          let privateKey = PrivateKey(base64Key: privateKeyB64),
          privateKey.publicKey.base64Key == clientPublicKey
    else { throw TunnelError.keyUnavailable }

    var iface = InterfaceConfiguration(privateKey: privateKey)
    // Fail closed: silently dropping an unparsable address would remove the IPv6 route
    // (IPv6 bypasses the tunnel) or the DNS servers (system resolver used outside the tunnel).
    let addresses = doc.addresses.compactMap { IPAddressRange(from: $0) }
    let dns = doc.dns.compactMap { DNSServer(from: $0) }
    guard addresses.count == doc.addresses.count, dns.count == doc.dns.count else {
      throw TunnelError.missingConfiguration
    }
    iface.addresses = addresses
    iface.dns = dns
    iface.mtu = UInt16(doc.mtu)

    guard let serverKey = PublicKey(base64Key: doc.serverPublicKey),
          let endpoint = Endpoint(from: doc.endpoint.endpointString)
    else { throw TunnelError.missingConfiguration }
    var peer = PeerConfiguration(publicKey: serverKey)
    peer.endpoint = endpoint
    // Full tunnel for both families, always (see TunnelDoc).
    peer.allowedIPs = ["0.0.0.0/0", "::/0"].compactMap { IPAddressRange(from: $0) }
    if doc.persistentKeepalive > 0 { peer.persistentKeepAlive = UInt16(doc.persistentKeepalive) }

    return TunnelConfiguration(name: "sentinel", interface: iface, peers: [peer])
  }

  static func stats(fromUAPI uapi: String) -> Data? {
    var rx: UInt64 = 0, tx: UInt64 = 0, sec: UInt64 = 0, nsec: UInt64 = 0
    for line in uapi.split(separator: "\n") {
      let kv = line.split(separator: "=", maxSplits: 1).map(String.init)
      guard kv.count == 2 else { continue }
      switch kv[0] {
      case "rx_bytes": rx += UInt64(kv[1]) ?? 0
      case "tx_bytes": tx += UInt64(kv[1]) ?? 0
      case "last_handshake_time_sec": sec = max(sec, UInt64(kv[1]) ?? 0)
      case "last_handshake_time_nsec": nsec = UInt64(kv[1]) ?? 0
      default: continue // private_key and other fields are never copied out
      }
    }
    let handshakeMs = sec > 0 ? Double(sec) * 1000 + Double(nsec) / 1_000_000 : 0
    return try? JSONSerialization.data(withJSONObject: [
      "lastHandshakeEpochMs": handshakeMs, "rxBytes": Double(rx), "txBytes": Double(tx),
    ])
  }
}

enum TunnelError: Error {
  case missingConfiguration
  case keyUnavailable
  case startFailed
}
