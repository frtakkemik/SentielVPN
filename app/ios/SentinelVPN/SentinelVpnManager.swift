import CryptoKit
import Foundation
import Network
import NetworkExtension
import UIKit

/// iOS counterpart of Android's TunnelController + ProfileStore.
/// Called from the ObjC++ TurboModule (SentinelVpnModule.mm). Results are plain
/// dictionaries matching the TS spec; errors are stable code strings.
@objc(SentinelVpnManager)
public final class SentinelVpnManager: NSObject {
  @objc public static let shared = SentinelVpnManager()

  public typealias Done = (_ result: Any?, _ errorCode: String?) -> Void

  private let queue = DispatchQueue(label: "com.sentinelvpn.manager") // serializes all state changes
  private let defaults = UserDefaults.standard
  private var manager: NETunnelProviderManager?
  private var seq: Double = 0
  private var lastStatus: [String: Any] = ["seq": 0.0, "tunnel": "down", "activeProfileId": "", "errorCode": ""]
  private var expectingStop = false
  /// Set after startTunnel() until the system reports connecting/up, so the stale
  /// "disconnected" status the system may still deliver is not read as a failed start.
  private var awaitingSystemStart = false
  private var statusObserver: NSObjectProtocol?

  /// Set by the module; receives every status change.
  @objc public var onStatus: (([String: Any]) -> Void)?

  private static let profilesKey = "sentinel.profiles.v1"
  private static let privacyKey = "sentinel.privacyAccepted.v1"
  private static let tunnelBundleId = (Bundle.main.bundleIdentifier ?? "com.sentinelvpn") + ".tunnel"

  override private init() {
    super.init()
    statusObserver = NotificationCenter.default.addObserver(
      forName: .NEVPNStatusDidChange, object: nil, queue: nil
    ) { [weak self] _ in self?.queue.async { self?.publishFromSystem() } }
    queue.async { self.loadManager { _ in self.publishFromSystem() } }
  }

  // MARK: - Profiles (public data in UserDefaults, private keys in the keychain)

  private struct StoredProfile {
    let id: String
    let name: String
    let publicKey: String
    let doc: TunnelDoc?
  }

  private func loadProfiles() -> [StoredProfile] {
    guard let arr = defaults.array(forKey: Self.profilesKey) as? [[String: String]] else { return [] }
    return arr.compactMap { d in
      guard let id = d["id"], let pk = d["publicKey"] else { return nil }
      // Fail closed: a corrupted stored document makes the profile incomplete.
      let doc = d["doc"].flatMap { try? TunnelDoc.parse($0, expectedClientPublicKey: pk) }
      return StoredProfile(id: id, name: d["name"] ?? "", publicKey: pk, doc: doc)
    }
  }

  private func saveProfiles(_ list: [StoredProfile]) {
    defaults.set(list.map { p -> [String: String] in
      var d = ["id": p.id, "name": p.name, "publicKey": p.publicKey]
      if let doc = p.doc { d["doc"] = doc.toJSONString() }
      return d
    }, forKey: Self.profilesKey)
  }

  private func profileDict(_ p: StoredProfile) -> [String: Any] {
    [
      "id": p.id, "name": p.name, "publicKey": p.publicKey, "complete": p.doc != nil,
      "endpoint": p.doc?.endpoint.endpointString ?? "", "addresses": p.doc?.addresses ?? [],
      "dns": p.doc?.dns ?? [], "ipv6Egress": p.doc?.ipv6Egress ?? false, "hasProbe": p.doc?.probe != nil,
      // The obfuscated transport is Android-only so far (docs/ADR/0004); never claim it on iOS.
      "hasStealth": false, "transportMode": "auto",
      "selected": defaults.string(forKey: Self.selectedKey) == p.id,
    ]
  }

  @objc public func listProfiles(_ done: @escaping Done) {
    queue.async { done(self.loadProfiles().map(self.profileDict), nil) }
  }

  @objc public func createDraftProfile(_ name: String, done: @escaping Done) {
    queue.async {
      let id = UUID().uuidString
      let key = Curve25519.KeyAgreement.PrivateKey() // X25519, generated on-device
      let publicKey = key.publicKey.rawRepresentation.base64EncodedString()
      guard SharedKeychain.storePrivateKey(key.rawRepresentation.base64EncodedString(), account: id) != nil else {
        done(nil, "KEY_STORE_ERROR")
        return
      }
      let trimmed = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(40))
      let p = StoredProfile(id: id, name: trimmed.isEmpty ? "Sunucu" : trimmed, publicKey: publicKey, doc: nil)
      self.saveProfiles(self.loadProfiles() + [p])
      done(self.profileDict(p), nil)
    }
  }

  /// Invite enrollment (see Enroller.swift): key pair made here, only the public key is sent.
  @objc public func enrollWithInvite(_ inviteJson: String, name: String, done: @escaping Done) {
    guard let invite = Invite.parse(inviteJson) else { return done(nil, "INVITE_INVALID") }
    let label = name.trimmingCharacters(in: .whitespacesAndNewlines)
    createDraftProfile(label.isEmpty ? invite.name : label) { result, err in
      guard err == nil, let draft = result as? [String: Any], let id = draft["id"] as? String,
            let publicKey = draft["publicKey"] as? String else { return done(nil, err ?? "UNKNOWN") }
      let discard = { (code: String) in
        // Leave no half-made profile (and its key) behind.
        self.queue.async {
          self.saveProfiles(self.loadProfiles().filter { $0.id != id })
          SharedKeychain.deletePrivateKey(account: id)
          done(nil, code)
        }
      }
      Enroller.enroll(invite, clientPublicKey: publicKey) { outcome in
        switch outcome {
        case .failure(let f):
          discard(f.rawValue)
        case .success(let json):
          guard let doc = try? TunnelDoc.parse(json, expectedClientPublicKey: publicKey) else { return discard("INVALID_CONFIG") }
          guard invite.matches(doc) else { return discard("ENROLL_MISMATCH") }
          self.completeProfile(id, json: json) { profile, err in
            if let err { return discard(err) }
            self.queue.async {
              self.defaults.set(id, forKey: Self.selectedKey)
              done(profile, nil)
            }
          }
        }
      }
    }
  }

  @objc public func completeProfile(_ id: String, json: String, done: @escaping Done) {
    queue.async {
      var list = self.loadProfiles()
      guard let i = list.firstIndex(where: { $0.id == id }) else { return done(nil, "PROFILE_NOT_FOUND") }
      guard let doc = try? TunnelDoc.parse(json, expectedClientPublicKey: list[i].publicKey) else {
        return done(nil, "INVALID_CONFIG")
      }
      list[i] = StoredProfile(id: id, name: list[i].name, publicKey: list[i].publicKey, doc: doc)
      self.saveProfiles(list)
      done(self.profileDict(list[i]), nil)
    }
  }

  private static let selectedKey = "sentinel.selectedProfile.v1"

  @objc public func selectProfile(_ id: String, done: @escaping Done) {
    queue.async {
      guard let p = self.loadProfiles().first(where: { $0.id == id }) else { return done(nil, "PROFILE_NOT_FOUND") }
      guard p.doc != nil else { return done(nil, "PROFILE_INCOMPLETE") }
      self.defaults.set(id, forKey: Self.selectedKey)
      done(nil, nil)
    }
  }

  @objc public func deleteProfile(_ id: String, done: @escaping Done) {
    queue.async {
      if (self.lastStatus["activeProfileId"] as? String) == id, (self.lastStatus["tunnel"] as? String) != "down" {
        return done(nil, "UNKNOWN")
      }
      self.saveProfiles(self.loadProfiles().filter { $0.id != id })
      SharedKeychain.deletePrivateKey(account: id)
      done(nil, nil)
    }
  }

  @objc public func copyPublicKey(_ id: String, done: @escaping Done) {
    queue.async {
      guard let p = self.loadProfiles().first(where: { $0.id == id }) else { return done(nil, "PROFILE_NOT_FOUND") }
      DispatchQueue.main.async {
        UIPasteboard.general.string = p.publicKey
        done(nil, nil)
      }
    }
  }

  /// Network facts for the Connection Doctor. iOS exposes no captive-portal flag or other
  /// apps' VPNs to us, so those are reported as unknown/false rather than guessed.
  /// iOS gives apps no view of routes, VPN DNS or battery policy: report "unknown" rather than guess.
  @objc public func securityReport(_ done: @escaping Done) {
    done([
      "tunnelIsDefault": "unknown", "defaultRouteV4": "unknown", "defaultRouteV6": "unknown",
      "vpnDns": [String](), "vpnDnsKnown": false, "privateDns": "unknown", "privateDnsServer": "",
      "batteryUnrestricted": "unknown", "wifiSecurity": "unknown", "vendor": "Apple",
    ], nil)
  }

  @objc public func networkReport(_ done: @escaping Done) {
    let monitor = NWPathMonitor()
    monitor.pathUpdateHandler = { path in
      monitor.cancel()
      self.loadManager { manager in
        let transport = path.usesInterfaceType(.wifi) ? "wifi"
          : path.usesInterfaceType(.cellular) ? "cellular"
          : path.usesInterfaceType(.wiredEthernet) ? "ethernet"
          : path.status == .satisfied ? "other" : "none"
        done([
          "hasNetwork": path.status != .unsatisfied, "validated": path.status == .satisfied,
          "captivePortal": false, "transport": transport, "otherVpn": "unknown",
          "vpnPermission": manager != nil,
        ], nil)
      }
    }
    monitor.start(queue: queue)
  }

  /// Presents the AVFoundation scanner over the current React Native view controller.
  @objc public func scanQr(_ done: @escaping Done) {
    DispatchQueue.main.async {
      guard var top = UIApplication.shared.connectedScenes
        .compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first
      else { return done(nil, "CAMERA_UNAVAILABLE") }
      while let presented = top.presentedViewController { top = presented }
      let scanner = QrScannerViewController { outcome in
        switch outcome {
        case .text(let text): done(text, nil)
        case .cancelled: done(nil, "SCAN_CANCELLED")
        case .permissionDenied: done(nil, "CAMERA_PERMISSION_DENIED")
        case .unavailable: done(nil, "CAMERA_UNAVAILABLE")
        }
      }
      top.present(scanner, animated: true)
    }
  }

  @objc public func setTransportMode(_ id: String, mode: String, done: @escaping Done) {
    // Accepted for API parity; iOS has only the WireGuard transport today.
    done(nil, mode == "auto" || mode == "stealth" ? nil : "INVALID_CONFIG")
  }

  @objc public func privacyAccepted() -> Bool { defaults.bool(forKey: Self.privacyKey) }
  @objc public func setPrivacyAccepted(_ v: Bool) { defaults.set(v, forKey: Self.privacyKey) }

  // MARK: - Tunnel

  private func loadManager(_ done: @escaping (NETunnelProviderManager?) -> Void) {
    NETunnelProviderManager.loadAllFromPreferences { managers, _ in
      self.queue.async {
        self.manager = managers?.first
        done(self.manager)
      }
    }
  }

  /// On iOS the "permission" is the user approving our VPN configuration in Settings.
  @objc public func requestPermission(_ done: @escaping Done) {
    queue.async {
      self.loadManager { existing in
        if existing != nil { return done(true, nil) }
        let m = NETunnelProviderManager()
        let proto = NETunnelProviderProtocol()
        proto.providerBundleIdentifier = Self.tunnelBundleId
        proto.serverAddress = "Sentinel"
        m.protocolConfiguration = proto
        m.localizedDescription = "Sentinel VPN"
        m.saveToPreferences { error in
          self.queue.async {
            if error != nil { return done(false, nil) }
            self.loadManager { _ in done(true, nil) }
          }
        }
      }
    }
  }

  @objc public func connect(_ profileId: String, done: @escaping Done) {
    queue.async {
      guard let p = self.loadProfiles().first(where: { $0.id == profileId }) else { return done(nil, "PROFILE_NOT_FOUND") }
      guard let doc = p.doc else { return done(nil, "PROFILE_INCOMPLETE") }
      guard let keyRef = SharedKeychain.persistentRef(account: p.id) else { return done(nil, "KEY_STORE_ERROR") }
      self.loadManager { existing in
        guard let m = existing else { return done(nil, "NOT_AUTHORIZED") }
        let proto = NETunnelProviderProtocol()
        proto.providerBundleIdentifier = Self.tunnelBundleId
        proto.serverAddress = doc.endpoint.endpointString
        // Public data only. The private key is referenced, never embedded.
        proto.providerConfiguration = ["doc": doc.toJSONString(), "clientPublicKey": p.publicKey, "profileId": p.id]
        proto.passwordReference = keyRef
        m.protocolConfiguration = proto
        m.isEnabled = true
        m.saveToPreferences { error in
          self.queue.async {
            if error != nil { return done(nil, "NOT_AUTHORIZED") }
            // Reload after save, as required before starting a freshly saved configuration.
            self.loadManager { reloaded in
              guard let session = reloaded?.connection as? NETunnelProviderSession else {
                return done(nil, "TUNNEL_START_FAILED")
              }
              do {
                self.expectingStop = false
                try session.startTunnel(options: nil)
                // Publish "connecting" before resolving, like Android, so JS never sees a
                // resolved connect while the status is still "down" (which would re-enable Connect).
                self.awaitingSystemStart = true
                self.publish(tunnel: "connecting", profileId: p.id, error: "")
                self.queue.asyncAfter(deadline: .now() + 15) {
                  guard self.awaitingSystemStart else { return }
                  self.awaitingSystemStart = false
                  self.publish(tunnel: "down", profileId: "", error: "TUNNEL_START_FAILED")
                }
                done(nil, nil)
              } catch {
                done(nil, "TUNNEL_START_FAILED")
              }
            }
          }
        }
      }
    }
  }

  @objc public func disconnect(_ done: @escaping Done) {
    queue.async {
      self.expectingStop = true
      self.awaitingSystemStart = false
      self.manager?.connection.stopVPNTunnel()
      done(nil, nil)
    }
  }

  @objc public func status() -> [String: Any] { queue.sync { lastStatus } }

  private func publishFromSystem() {
    let st = manager?.connection.status ?? .invalid
    let tunnel: String
    switch st {
    case .connecting: tunnel = "connecting"
    case .connected, .reasserting: tunnel = "up"
    case .disconnecting: tunnel = "disconnecting"
    default: tunnel = "down"
    }
    if awaitingSystemStart {
      if tunnel == "down" { return }
      awaitingSystemStart = false
    }
    let prev = lastStatus["tunnel"] as? String
    var error = ""
    if tunnel == "down", let prev, prev != "down", !expectingStop {
      // Stopped by the system, Settings, another VPN, or a failed start in the extension.
      error = prev == "connecting" ? "TUNNEL_START_FAILED" : "TUNNEL_STOPPED_EXTERNALLY"
    }
    if tunnel == "down" { expectingStop = false }
    let profileId = tunnel == "down"
      ? ""
      : ((manager?.protocolConfiguration as? NETunnelProviderProtocol)?.providerConfiguration?["profileId"] as? String ?? "")
    if prev == tunnel, (lastStatus["activeProfileId"] as? String) == profileId, error.isEmpty { return }
    publish(tunnel: tunnel, profileId: profileId, error: error)
  }

  /// Must be called on `queue`.
  private func publish(tunnel: String, profileId: String, error: String) {
    seq += 1
    lastStatus = ["seq": seq, "tunnel": tunnel, "activeProfileId": profileId, "errorCode": error]
    let snapshot = lastStatus
    DispatchQueue.main.async { self.onStatus?(snapshot) }
  }

  @objc public func diagnostics(_ done: @escaping Done) {
    queue.async {
      let base: [String: Any] = [
        "tunnel": self.lastStatus["tunnel"] ?? "down", "activeProfileId": self.lastStatus["activeProfileId"] ?? "",
        "lastHandshakeEpochMs": 0.0, "rxBytes": 0.0, "txBytes": 0.0,
        // iOS exposes no reliable public API for these; reported honestly as unknown.
        "alwaysOn": "unknown", "lockdown": "unknown", "backendVersion": "WireGuardKit", "platform": "ios",
        "transport": "",
      ]
      guard (self.lastStatus["tunnel"] as? String) == "up",
            let session = self.manager?.connection as? NETunnelProviderSession
      else { return done(base, nil) }
      do {
        try session.sendProviderMessage(Data("stats".utf8)) { data in
          var out = base
          if let data, let s = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            out["lastHandshakeEpochMs"] = s["lastHandshakeEpochMs"] ?? 0.0
            out["rxBytes"] = s["rxBytes"] ?? 0.0
            out["txBytes"] = s["txBytes"] ?? 0.0
            if let port = s["port"] as? Int, port > 0 { out["transport"] = "WireGuard · UDP (port)" }
          }
          done(out, nil)
        }
      } catch {
        done(base, nil)
      }
    }
  }

  // MARK: - In-tunnel probe ("SENTINEL-PROBE 1", see server/sentinel-probe.py)

  @objc public func probe(_ done: @escaping Done) {
    queue.async {
      let now = Date().timeIntervalSince1970 * 1000
      func fail(_ code: String) -> [String: Any] {
        ["ok": false, "errorCode": code, "clientTunnelIp": "", "serverEgressIpv4": "", "serverEgressIpv6": "",
         "rttMs": 0.0, "checkedAtEpochMs": now]
      }
      let id = self.lastStatus["activeProfileId"] as? String ?? ""
      guard (self.lastStatus["tunnel"] as? String) == "up",
            let doc = self.loadProfiles().first(where: { $0.id == id })?.doc
      else { return done(fail("PROBE_UNREACHABLE"), nil) }
      guard let probe = doc.probe, let port = NWEndpoint.Port(rawValue: UInt16(probe.port)) else {
        return done(fail("PROBE_NOT_CONFIGURED"), nil)
      }

      let conn = NWConnection(host: NWEndpoint.Host(probe.host), port: port, using: .tcp)
      let started = Date()
      var finished = false
      let finish: ([String: Any]) -> Void = { result in
        self.queue.async {
          guard !finished else { return }
          finished = true
          conn.cancel()
          done(result, nil)
        }
      }
      self.queue.asyncAfter(deadline: .now() + 4) { finish(fail("PROBE_UNREACHABLE")) }
      conn.stateUpdateHandler = { state in
        switch state {
        case .ready:
          conn.send(content: Data("SENTINEL-PROBE 1\n".utf8), completion: .contentProcessed { _ in })
          conn.receive(minimumIncompleteLength: 1, maximumLength: 1024) { data, _, _, _ in
            let rtt = Date().timeIntervalSince(started) * 1000
            let line = data.flatMap { String(data: $0, encoding: .utf8) }?
              .split(separator: "\n").first.map(String.init) ?? ""
            guard let obj = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any],
                  (obj["v"] as? Int) == 1, (obj["clientIp"] as? String) == doc.ipv4Address
            else { return finish(fail("PROBE_MISMATCH")) }
            func ip(_ k: String) -> String {
              let s = obj[k] as? String ?? ""
              return TunnelDoc.isIPv4(s) || TunnelDoc.isIPv6(s) ? s : ""
            }
            finish(["ok": true, "errorCode": "", "clientTunnelIp": doc.ipv4Address,
                    "serverEgressIpv4": ip("egressIpv4"), "serverEgressIpv6": ip("egressIpv6"),
                    "rttMs": rtt, "checkedAtEpochMs": now])
          }
        case .failed, .cancelled:
          finish(fail("PROBE_UNREACHABLE"))
        default:
          break
        }
      }
      conn.start(queue: self.queue)
    }
  }
}
