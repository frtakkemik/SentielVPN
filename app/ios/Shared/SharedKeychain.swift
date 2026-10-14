import Foundation
import Security

/// Keychain access shared by the app and the packet-tunnel extension.
///
/// Private keys are stored as generic-password items in a keychain access group
/// both targets are entitled to, with `AfterFirstUnlockThisDeviceOnly` so they
/// are never synced to iCloud or restored to another device, yet remain
/// available to an on-demand tunnel after the first unlock following a reboot.
enum SharedKeychain {
  private static let service = "com.sentinelvpn.wgkey"

  /// "$(AppIdentifierPrefix)com.sentinelvpn.shared", expanded at build time via Info.plist.
  static var accessGroup: String? {
    Bundle.main.object(forInfoDictionaryKey: "SentinelKeychainGroup") as? String
  }

  private static func baseQuery(account: String) -> [String: Any] {
    var q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
    ]
    if let group = accessGroup { q[kSecAttrAccessGroup as String] = group }
    return q
  }

  /// Stores the base64 private key and returns a persistent reference for NETunnelProviderProtocol.
  static func storePrivateKey(_ base64: String, account: String) -> Data? {
    SecItemDelete(baseQuery(account: account) as CFDictionary)
    var add = baseQuery(account: account)
    add[kSecValueData as String] = Data(base64.utf8)
    add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    add[kSecReturnPersistentRef as String] = true
    var ref: CFTypeRef?
    guard SecItemAdd(add as CFDictionary, &ref) == errSecSuccess else { return nil }
    return ref as? Data
  }

  static func persistentRef(account: String) -> Data? {
    var q = baseQuery(account: account)
    q[kSecReturnPersistentRef as String] = true
    var ref: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &ref) == errSecSuccess else { return nil }
    return ref as? Data
  }

  static func readPrivateKey(persistentRef: Data) -> String? {
    let q: [String: Any] = [
      kSecValuePersistentRef as String: persistentRef,
      kSecReturnData as String: true,
    ]
    var out: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
    return String(data: data, encoding: .utf8)
  }

  static func readPrivateKey(account: String) -> String? {
    var q = baseQuery(account: account)
    q[kSecReturnData as String] = true
    var out: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
    return String(data: data, encoding: .utf8)
  }

  static func deletePrivateKey(account: String) {
    SecItemDelete(baseQuery(account: account) as CFDictionary)
  }
}
