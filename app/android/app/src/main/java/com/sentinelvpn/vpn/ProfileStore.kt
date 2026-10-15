package com.sentinelvpn.vpn

import android.content.Context
import android.content.SharedPreferences
import android.util.Base64
import com.wireguard.crypto.Key
import com.wireguard.crypto.KeyPair
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Public, non-secret profile data. The private key is stored separately and encrypted. */
data class StoredProfile(
  val id: String,
  val name: String,
  val publicKey: String,
  val doc: Provisioning.Doc?,
) {
  val complete: Boolean get() = doc != null
}

/**
 * Persists profiles in app-private SharedPreferences (excluded from backup).
 * All access is synchronized; profile counts are tiny so whole-list rewrites are fine.
 */
class ProfileStore(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences("sentinel_profiles", Context.MODE_PRIVATE)
  private val keys: SharedPreferences =
    context.applicationContext.getSharedPreferences("sentinel_keys", Context.MODE_PRIVATE)

  @Synchronized
  fun list(): List<StoredProfile> {
    val raw = prefs.getString(KEY_PROFILES, null) ?: return emptyList()
    val arr = JSONArray(raw)
    return (0 until arr.length()).mapNotNull { i -> decode(arr.getJSONObject(i)) }
  }

  @Synchronized
  fun get(id: String): StoredProfile? = list().firstOrNull { it.id == id }

  /** Generates a fresh key pair on-device. Only the public half ever leaves this class. */
  @Synchronized
  fun createDraft(name: String): StoredProfile {
    val cleanName = name.trim().take(40).ifEmpty { "Sunucu" }
    val id = UUID.randomUUID().toString()
    val pair = KeyPair()
    val privateBytes = pair.privateKey.bytes
    try {
      val sealed = KeyVault.seal(privateBytes, id)
      keys.edit().putString(id, Base64.encodeToString(sealed, Base64.NO_WRAP)).commit()
    } finally {
      privateBytes.fill(0)
    }
    val profile = StoredProfile(id, cleanName, pair.publicKey.toBase64(), null)
    save(list() + profile)
    return profile
  }

  @Synchronized
  fun complete(id: String, provisioningJson: String): StoredProfile {
    val existing = get(id) ?: throw VpnException(VpnErrors.PROFILE_NOT_FOUND)
    val doc = try {
      Provisioning.parse(provisioningJson, existing.publicKey)
    } catch (e: Provisioning.InvalidProvisioning) {
      throw VpnException(VpnErrors.INVALID_CONFIG, e.issue)
    }
    val updated = existing.copy(doc = doc)
    save(list().map { if (it.id == id) updated else it })
    return updated
  }

  @Synchronized
  fun delete(id: String) {
    save(list().filterNot { it.id == id })
    keys.edit().remove(id).commit()
    prefs.edit().remove("port_$id").remove("transport_$id").remove("mode_$id").apply()
    if (lastProfileId() == id) setLastProfileId(null)
  }

  /** Decrypts the private key for immediate use by the tunnel; callers must not retain or log it. */
  @Synchronized
  fun privateKey(id: String): Key {
    val raw = privateKeyBytes(id)
    try {
      return Key.fromBytes(raw)
    } finally {
      raw.fill(0)
    }
  }

  /** Raw 32-byte private key for the AmneziaWG transport. Caller must zero the array after use. */
  @Synchronized
  fun privateKeyBytes(id: String): ByteArray {
    val b64 = keys.getString(id, null) ?: throw VpnException(VpnErrors.KEY_STORE_ERROR, "missing key")
    return KeyVault.open(Base64.decode(b64, Base64.NO_WRAP), id)
  }

  /** Last transport that completed a handshake, e.g. "wg:443" or "awg:51821". */
  fun preferredTransport(id: String): String? = prefs.getString("transport_$id", null)

  fun setPreferredTransport(id: String, value: String) {
    prefs.edit().putString("transport_$id", value).apply()
  }

  /** "auto" (WireGuard first, AmneziaWG fallback) or "stealth" (AmneziaWG only). */
  fun transportMode(id: String): String = prefs.getString("mode_$id", "auto") ?: "auto"

  fun setTransportMode(id: String, mode: String) {
    require(mode == "auto" || mode == "stealth")
    prefs.edit().putString("mode_$id", mode).apply()
  }

  fun lastProfileId(): String? = prefs.getString(KEY_LAST, null)

  fun setLastProfileId(id: String?) {
    prefs.edit().apply { if (id == null) remove(KEY_LAST) else putString(KEY_LAST, id) }.apply()
  }

  /**
   * True after the user (or Always-on) connected and until the user explicitly
   * disconnects or the OS hands the VPN to someone else. Survives process death so a
   * crashed or force-stopped app resumes protection when it starts again.
   */
  fun wantConnected(): Boolean = prefs.getBoolean(KEY_WANT_CONNECTED, false)

  fun setWantConnected(want: Boolean) {
    prefs.edit().putBoolean(KEY_WANT_CONNECTED, want).apply()
  }

  /** Port that last produced a handshake for this profile (tried first next time). */
  fun preferredPort(id: String): Int? = prefs.getInt("port_$id", 0).takeIf { it in 1..65535 }

  fun setPreferredPort(id: String, port: Int) {
    prefs.edit().putInt("port_$id", port).apply()
  }

  fun privacyAccepted(): Boolean = prefs.getBoolean(KEY_PRIVACY, false)

  fun setPrivacyAccepted(accepted: Boolean) {
    prefs.edit().putBoolean(KEY_PRIVACY, accepted).apply()
  }

  private fun save(profiles: List<StoredProfile>) {
    val arr = JSONArray()
    profiles.forEach { arr.put(encode(it)) }
    prefs.edit().putString(KEY_PROFILES, arr.toString()).commit()
  }

  private fun encode(p: StoredProfile): JSONObject = JSONObject().apply {
    put("id", p.id)
    put("name", p.name)
    put("publicKey", p.publicKey)
    // Re-serialize the validated document; it is re-validated on every load.
    p.doc?.let { d ->
      put("doc", JSONObject().apply {
        put("v", 1)
        put("endpoint", d.endpoint.toEndpointString())
        put("serverPublicKey", d.serverPublicKey)
        put("clientPublicKey", d.clientPublicKey)
        put("addresses", JSONArray(d.addresses))
        put("ipv6Egress", d.ipv6Egress)
        put("dns", JSONArray(d.dns))
        put("mtu", d.mtu)
        put("persistentKeepalive", d.persistentKeepalive)
        d.probe?.let { put("probe", it.toEndpointString()) }
        if (d.altPorts.isNotEmpty()) put("altPorts", JSONArray(d.altPorts))
        d.awg?.let { a ->
          put("awg", JSONObject().apply {
            put("port", a.port)
            put("addresses", JSONArray(a.addresses))
            put("dns", JSONArray(a.dns))
            a.probe?.let { put("probe", it.toEndpointString()) }
            put("jc", a.jc); put("jmin", a.jmin); put("jmax", a.jmax)
            put("s1", a.s1); put("s2", a.s2); put("s3", a.s3); put("s4", a.s4)
            put("h1", a.h1); put("h2", a.h2); put("h3", a.h3); put("h4", a.h4)
          })
        }
      })
    }
  }

  private fun decode(o: JSONObject): StoredProfile? {
    val id = o.optString("id").ifEmpty { return null }
    val publicKey = o.optString("publicKey")
    val doc = o.optJSONObject("doc")?.let {
      // Fail closed: a tampered/corrupted stored document makes the profile incomplete.
      runCatching { Provisioning.parse(it.toString(), publicKey) }.getOrNull()
    }
    return StoredProfile(id, o.optString("name"), publicKey, doc)
  }

  private companion object {
    const val KEY_PROFILES = "profiles_v1"
    const val KEY_LAST = "last_profile_id"
    const val KEY_PRIVACY = "privacy_accepted_v1"
    const val KEY_WANT_CONNECTED = "want_connected_v1"
  }
}
