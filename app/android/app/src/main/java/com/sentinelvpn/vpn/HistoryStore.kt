package com.sentinelvpn.vpn

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * On-device protection timeline ("Koruma geçmişi"). Records only what the app itself did
 * or observed — tunnel up/down, why it went down, verification gained/lost — with the
 * profile id and transport. Never destinations, IPs or keys. Kept 7 days / 500 events,
 * excluded from backups (data_extraction_rules exclude all app data), never transmitted,
 * and can be switched off or wiped by the user.
 */
class HistoryStore(context: Context) {
  private val prefs = context.getSharedPreferences("sentinel_history", Context.MODE_PRIVATE)

  data class Event(val t: Long, val type: String, val profileId: String, val detail: String)

  var enabled: Boolean
    get() = prefs.getBoolean(KEY_ENABLED, true)
    set(v) {
      prefs.edit().putBoolean(KEY_ENABLED, v).apply()
      if (!v) clear()
    }

  @Synchronized
  fun record(type: String, profileId: String = "", detail: String = "", now: Long = System.currentTimeMillis()) {
    if (!enabled || type !in TYPES) return
    val kept = load().filter { now - it.t <= RETENTION_MS }.takeLast(MAX_EVENTS - 1)
    save(kept + Event(now, type, profileId, detail.take(64)))
  }

  @Synchronized
  fun list(now: Long = System.currentTimeMillis()): List<Event> = load().filter { now - it.t <= RETENTION_MS }

  @Synchronized
  fun clear() {
    prefs.edit().remove(KEY_EVENTS).apply()
  }

  private fun load(): List<Event> = runCatching {
    val a = JSONArray(prefs.getString(KEY_EVENTS, "[]"))
    (0 until a.length()).map { i ->
      val o = a.getJSONObject(i)
      Event(o.getLong("t"), o.getString("e"), o.optString("p"), o.optString("d"))
    }
  }.getOrDefault(emptyList())

  private fun save(events: List<Event>) {
    val a = JSONArray()
    events.forEach { a.put(JSONObject().put("t", it.t).put("e", it.type).put("p", it.profileId).put("d", it.detail)) }
    prefs.edit().putString(KEY_EVENTS, a.toString()).apply()
  }

  companion object {
    private const val KEY_EVENTS = "events_v1"
    private const val KEY_ENABLED = "enabled_v1"
    const val RETENTION_MS = 7L * 24 * 60 * 60 * 1000
    const val MAX_EVENTS = 500

    /** Closed set shared with src/vpn/history.ts. */
    val TYPES = setOf(
      "app_start", // process (re)started: the previous session ended at an unknown time if it was up
      "up", // tunnel up (detail = transport label)
      "down_user", // user disconnected
      "down_external", // revoked / another VPN took over / OS stopped it
      "connect_failed", // detail = error code
      "verified", // in-tunnel check passed (reported by the UI layer)
      "unverified", // verification lost while the tunnel stayed up
      "always_on", // started by the OS (Always-on VPN / boot)
    )
  }
}
