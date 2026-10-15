package com.sentinelvpn.vpn

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.VpnService
import android.provider.Settings
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.sentinelvpn.vpn.specs.NativeSentinelVpnSpec

/**
 * TurboModule bridge. Thin by design: validation, key handling and tunnel
 * control live in [ProfileStore] / [TunnelController]. Nothing secret is ever
 * written into a map that goes to JS.
 */
class SentinelVpnModule(private val ctx: ReactApplicationContext) :
  NativeSentinelVpnSpec(ctx), ActivityEventListener {

  private var pendingPermission: Promise? = null
  private var pendingScan: Promise? = null
  private val statusListener: (TunnelController.Status) -> Unit = { emitOnStatusChanged(statusMap(it)) }

  init {
    TunnelController.init(ctx)
    ctx.addActivityEventListener(this)
    TunnelController.addListener(statusListener)
  }

  override fun invalidate() {
    TunnelController.removeListener(statusListener)
    ctx.removeActivityEventListener(this)
    pendingPermission?.reject(VpnErrors.PERMISSION_DENIED, "module invalidated")
    pendingPermission = null
    pendingScan?.reject(VpnErrors.SCAN_CANCELLED, VpnErrors.SCAN_CANCELLED)
    pendingScan = null
    super.invalidate()
  }

  private val store get() = TunnelController.store
  private val enrollThread = java.util.concurrent.Executors.newSingleThreadExecutor { Thread(it, "sentinel-enroll") }

  override fun getStatus(promise: Promise) {
    promise.resolve(statusMap(TunnelController.status))
  }

  override fun listProfiles(promise: Promise) = guard(promise) {
    val arr = Arguments.createArray()
    store.list().forEach { arr.pushMap(profileMap(it)) }
    promise.resolve(arr)
  }

  override fun createDraftProfile(name: String, promise: Promise) = guard(promise) {
    promise.resolve(profileMap(store.createDraft(name)))
  }

  override fun completeProfile(id: String, provisioningJson: String, promise: Promise) = guard(promise) {
    promise.resolve(profileMap(store.complete(id, provisioningJson)))
  }

  override fun enrollWithInvite(inviteJson: String, name: String, promise: Promise) {
    // Network I/O (up to ~40 s): never on the module thread.
    enrollThread.execute {
      guard(promise) {
        val invite = try {
          Invite.parse(inviteJson)
        } catch (e: Invite.InvalidInvite) {
          throw VpnException(VpnErrors.INVITE_INVALID)
        }
        val draft = store.createDraft(name.trim().ifEmpty { invite.name })
        try {
          val docJson = Enroller.enroll(invite, draft.publicKey)
          val doc = try {
            Provisioning.parse(docJson, draft.publicKey)
          } catch (e: Provisioning.InvalidProvisioning) {
            throw VpnException(VpnErrors.INVALID_CONFIG, e.issue)
          }
          if (!Invite.docMatches(doc, invite)) throw VpnException(VpnErrors.ENROLL_MISMATCH)
          val profile = store.complete(draft.id, docJson)
          store.setLastProfileId(profile.id)
          promise.resolve(profileMap(profile))
        } catch (e: Exception) {
          store.delete(draft.id) // leave no half-made profile (and its key) behind
          throw e
        }
      }
    }
  }

  override fun selectProfile(id: String, promise: Promise) = guard(promise) {
    val p = store.get(id) ?: throw VpnException(VpnErrors.PROFILE_NOT_FOUND)
    if (!p.complete) throw VpnException(VpnErrors.PROFILE_INCOMPLETE)
    store.setLastProfileId(id)
    promise.resolve(null)
  }

  override fun deleteProfile(id: String, promise: Promise) = guard(promise) {
    val st = TunnelController.status
    if (st.activeProfileId == id && st.tunnel != "down") {
      throw VpnException(VpnErrors.UNKNOWN, "profile in use")
    }
    store.delete(id)
    promise.resolve(null)
  }

  override fun requestPermission(promise: Promise) {
    val intent = VpnService.prepare(ctx)
    if (intent == null) {
      promise.resolve(true)
      return
    }
    val activity = ctx.currentActivity
    if (activity == null || pendingPermission != null) {
      promise.resolve(false)
      return
    }
    pendingPermission = promise
    try {
      activity.startActivityForResult(intent, REQUEST_VPN_PERMISSION)
    } catch (e: Exception) {
      pendingPermission = null
      promise.resolve(false)
    }
  }

  override fun scanQrCode(promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null || pendingScan != null) {
      promise.reject(VpnErrors.CAMERA_UNAVAILABLE, VpnErrors.CAMERA_UNAVAILABLE)
      return
    }
    pendingScan = promise
    try {
      activity.startActivityForResult(Intent(activity, QrScanActivity::class.java), REQUEST_QR_SCAN)
    } catch (e: Exception) {
      pendingScan = null
      promise.reject(VpnErrors.CAMERA_UNAVAILABLE, VpnErrors.CAMERA_UNAVAILABLE)
    }
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode == REQUEST_QR_SCAN) {
      val p = pendingScan ?: return
      pendingScan = null
      val text = data?.getStringExtra(QrScanActivity.EXTRA_TEXT)
      when {
        resultCode == Activity.RESULT_OK && text != null -> p.resolve(text)
        resultCode == QrScanActivity.RESULT_PERMISSION_DENIED ->
          p.reject(VpnErrors.CAMERA_PERMISSION_DENIED, VpnErrors.CAMERA_PERMISSION_DENIED)
        resultCode == QrScanActivity.RESULT_CAMERA_UNAVAILABLE ->
          p.reject(VpnErrors.CAMERA_UNAVAILABLE, VpnErrors.CAMERA_UNAVAILABLE)
        else -> p.reject(VpnErrors.SCAN_CANCELLED, VpnErrors.SCAN_CANCELLED)
      }
      return
    }
    if (requestCode != REQUEST_VPN_PERMISSION) return
    val p = pendingPermission ?: return
    pendingPermission = null
    p.resolve(resultCode == Activity.RESULT_OK)
  }

  override fun onNewIntent(intent: Intent) = Unit

  override fun connect(profileId: String, promise: Promise) {
    TunnelController.connect(profileId) { err ->
      if (err == null) promise.resolve(null) else promise.reject(err.code, err.code)
    }
  }

  override fun disconnect(promise: Promise) {
    TunnelController.disconnect { err ->
      if (err == null) promise.resolve(null) else promise.reject(err.code, err.code)
    }
  }

  override fun getDiagnostics(promise: Promise) {
    TunnelController.diagnostics { d ->
      promise.resolve(
        Arguments.createMap().apply {
          putString("tunnel", d.tunnel)
          putString("activeProfileId", d.activeProfileId)
          putDouble("lastHandshakeEpochMs", d.lastHandshakeEpochMs.toDouble())
          putDouble("rxBytes", d.rxBytes.toDouble())
          putDouble("txBytes", d.txBytes.toDouble())
          putString("alwaysOn", d.alwaysOn)
          putString("lockdown", d.lockdown)
          putString("backendVersion", d.backendVersion)
          putString("transport", d.transport)
          putString("platform", "android")
        },
      )
    }
  }

  override fun runTunnelProbe(promise: Promise) {
    TunnelController.probe { r ->
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("ok", r.ok)
          putString("errorCode", r.errorCode)
          putString("clientTunnelIp", r.clientTunnelIp)
          putString("serverEgressIpv4", r.serverEgressIpv4)
          putString("serverEgressIpv6", r.serverEgressIpv6)
          putDouble("rttMs", r.rttMs)
          putDouble("checkedAtEpochMs", r.checkedAtEpochMs.toDouble())
        },
      )
    }
  }

  override fun getNetworkReport(promise: Promise) = guard(promise) {
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    var best: NetworkCapabilities? = null
    var vpnNetworkPresent = false
    @Suppress("DEPRECATION") // allNetworks is the only way to see non-default networks without callbacks.
    for (network in cm.allNetworks) {
      val caps = cm.getNetworkCapabilities(network) ?: continue
      if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) {
        vpnNetworkPresent = true
      } else if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
        val validated = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        if (best == null || (validated && !best!!.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))) {
          best = caps
        }
      }
    }
    val caps = best
    val transport = when {
      caps == null -> "none"
      caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
      caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
      caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "ethernet"
      else -> "other"
    }
    val ourTunnelUp = TunnelController.status.tunnel != "down"
    promise.resolve(
      Arguments.createMap().apply {
        putBoolean("hasNetwork", caps != null)
        putBoolean("validated", caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ?: false)
        putBoolean("captivePortal", caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL) ?: false)
        putString("transport", transport)
        // A VPN network while ours is down can only belong to another app.
        putString("otherVpn", if (vpnNetworkPresent && !ourTunnelUp) "yes" else "no")
        putBoolean("vpnPermission", VpnService.prepare(ctx) == null)
      },
    )
  }

  override fun getHistory(promise: Promise) = guard(promise) {
    val h = TunnelController.history
    promise.resolve(
      Arguments.createMap().apply {
        putBoolean("enabled", h.enabled)
        putBoolean("supported", true)
        putArray(
          "events",
          Arguments.createArray().apply {
            h.list().forEach { e ->
              pushMap(
                Arguments.createMap().apply {
                  putDouble("t", e.t.toDouble())
                  putString("type", e.type)
                  putString("profileId", e.profileId)
                  putString("detail", e.detail)
                },
              )
            }
          },
        )
      },
    )
  }

  /** Only the UI knows when verification is gained or lost; it may record exactly those two. */
  override fun recordHistoryEvent(type: String, profileId: String) {
    if (type == "verified" || type == "unverified") TunnelController.history.record(type, profileId)
  }

  override fun setHistoryEnabled(enabled: Boolean, promise: Promise) = guard(promise) {
    TunnelController.history.enabled = enabled
    promise.resolve(null)
  }

  override fun clearHistory(promise: Promise) = guard(promise) {
    TunnelController.history.clear()
    promise.resolve(null)
  }

  override fun getWifiGuard(promise: Promise) = guard(promise) {
    promise.resolve(
      Arguments.createMap().apply {
        putBoolean("supported", WifiGuard.supported)
        putBoolean("enabled", WifiGuard.isEnabled(ctx))
        putBoolean("notificationsAllowed", WifiGuard.notificationsAllowed(ctx))
      },
    )
  }

  override fun setWifiGuard(enabled: Boolean, promise: Promise) = guard(promise) {
    if (enabled && !WifiGuard.supported) throw VpnException(VpnErrors.UNKNOWN, "unsupported")
    WifiGuard.setEnabled(ctx, enabled)
    promise.resolve(null)
  }

  override fun getSecurityReport(promise: Promise) = guard(promise) {
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    var vpnLp: android.net.LinkProperties? = null
    var wifiCaps: NetworkCapabilities? = null
    @Suppress("DEPRECATION")
    for (network in cm.allNetworks) {
      val caps = cm.getNetworkCapabilities(network) ?: continue
      if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) {
        vpnLp = cm.getLinkProperties(network)
      } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
        wifiCaps = caps
      }
    }
    val defaultIsVpn = cm.activeNetwork?.let { cm.getNetworkCapabilities(it) }
      ?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true
    val defaults = vpnLp?.routes.orEmpty().filter { it.isDefaultRoute }
    fun tri(known: Boolean, v: Boolean) = if (!known) "unknown" else if (v) "yes" else "no"
    val lp = vpnLp
    val privateDns = when {
      lp == null -> "unknown"
      lp.privateDnsServerName != null -> "strict"
      lp.isPrivateDnsActive -> "opportunistic"
      else -> "off"
    }
    val power = ctx.getSystemService(android.os.PowerManager::class.java)
    val wifi = when {
      wifiCaps == null -> "none"
      android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S -> "unknown"
      else -> when ((wifiCaps.transportInfo as? android.net.wifi.WifiInfo)?.currentSecurityType) {
        android.net.wifi.WifiInfo.SECURITY_TYPE_OPEN -> "open"
        android.net.wifi.WifiInfo.SECURITY_TYPE_WEP -> "wep"
        null, android.net.wifi.WifiInfo.SECURITY_TYPE_UNKNOWN -> "unknown"
        else -> "secure" // WPA2/WPA3/OWE/EAP: link-layer encryption present
      }
    }
    promise.resolve(
      Arguments.createMap().apply {
        putString("tunnelIsDefault", if (defaultIsVpn) "yes" else "no")
        putString("defaultRouteV4", tri(lp != null, defaults.any { it.destination.address is java.net.Inet4Address }))
        putString("defaultRouteV6", tri(lp != null, defaults.any { it.destination.address is java.net.Inet6Address }))
        putArray("vpnDns", Arguments.fromList(lp?.dnsServers.orEmpty().mapNotNull { it.hostAddress }))
        putBoolean("vpnDnsKnown", lp != null)
        putString("privateDns", privateDns)
        putString("privateDnsServer", lp?.privateDnsServerName ?: "")
        putString("batteryUnrestricted", if (power.isIgnoringBatteryOptimizations(ctx.packageName)) "yes" else "no")
        putString("wifiSecurity", wifi)
        putString("vendor", android.os.Build.MANUFACTURER ?: "")
      },
    )
  }

  override fun openSystemSettings(page: String) {
    val pkg = android.net.Uri.parse("package:" + ctx.packageName)
    val candidates = when (page) {
      "battery" -> listOf(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
      "privateDns" -> listOf(Intent(Settings.ACTION_WIRELESS_SETTINGS))
      // Vendor autostart managers have no public API; try the known screen, then app details.
      "autostart" -> listOf(
        Intent().setComponent(android.content.ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")),
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg),
      )
      "notifications" -> listOf(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName))
      else -> listOf(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg))
    }
    for (intent in candidates) {
      if (runCatching { ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess) return
    }
  }

  override fun setTransportMode(profileId: String, mode: String, promise: Promise) = guard(promise) {
    if (mode != "auto" && mode != "stealth") throw VpnException(VpnErrors.INVALID_CONFIG)
    store.get(profileId) ?: throw VpnException(VpnErrors.PROFILE_NOT_FOUND)
    TunnelController.setTransportMode(profileId, mode)
    promise.resolve(null)
  }

  override fun openSystemVpnSettings() {
    val intent = Intent(Settings.ACTION_VPN_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { ctx.startActivity(intent) }
  }

  override fun copyPublicKey(profileId: String, promise: Promise) = guard(promise) {
    val profile = store.get(profileId) ?: throw VpnException(VpnErrors.PROFILE_NOT_FOUND)
    val clipboard = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText("WireGuard public key", profile.publicKey))
    promise.resolve(null)
  }

  override fun getPrivacyAccepted(promise: Promise) {
    promise.resolve(store.privacyAccepted())
  }

  override fun setPrivacyAccepted(accepted: Boolean, promise: Promise) {
    store.setPrivacyAccepted(accepted)
    promise.resolve(null)
  }

  private inline fun guard(promise: Promise, block: () -> Unit) {
    try {
      block()
    } catch (e: VpnException) {
      promise.reject(e.code, e.code)
    } catch (e: Exception) {
      promise.reject(VpnErrors.UNKNOWN, VpnErrors.UNKNOWN)
    }
  }

  private fun statusMap(s: TunnelController.Status): WritableMap = Arguments.createMap().apply {
    putDouble("seq", s.seq.toDouble())
    putString("tunnel", s.tunnel)
    putString("activeProfileId", s.activeProfileId)
    putString("errorCode", s.errorCode)
  }

  private fun profileMap(p: StoredProfile): WritableMap = Arguments.createMap().apply {
    putString("id", p.id)
    putString("name", p.name)
    putString("publicKey", p.publicKey)
    putBoolean("complete", p.complete)
    putString("endpoint", p.doc?.endpoint?.toEndpointString() ?: "")
    putArray("addresses", Arguments.fromList(p.doc?.addresses ?: emptyList<String>()))
    putArray("dns", Arguments.fromList(p.doc?.dns ?: emptyList<String>()))
    putBoolean("ipv6Egress", p.doc?.ipv6Egress ?: false)
    putBoolean("hasProbe", p.doc?.probe != null)
    putBoolean("hasStealth", p.doc?.awg != null)
    putBoolean("selected", p.id == store.lastProfileId())
    putString("transportMode", store.transportMode(p.id))
  }

  companion object {
    const val NAME = NativeSentinelVpnSpec.NAME
    private const val REQUEST_VPN_PERMISSION = 0x5e17
    private const val REQUEST_QR_SCAN = 0x5e18
  }
}
