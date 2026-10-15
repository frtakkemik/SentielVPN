package com.sentinelvpn.vpn

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiInfo
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.sentinelvpn.MainActivity
import com.sentinelvpn.R

/**
 * Untrusted Wi-Fi alert: when the phone joins an unencrypted (open / WEP) Wi-Fi network
 * while our tunnel is down, post one notification with a "Connect" action.
 *
 * Works while the app is closed: the network request is registered with a PendingIntent,
 * which the OS keeps until reboot (re-registered on boot / update / app start). It reads
 * only the link-layer security type (Android 12+); no SSID, no location permission,
 * nothing leaves the device. Opt-in.
 */
object WifiGuard {
  private const val TAG = "SentinelWifiGuard"
  private const val PREFS = "sentinel_wifi_guard"
  private const val KEY_ENABLED = "enabled_v1"
  private const val KEY_LAST_NET = "last_network"
  private const val KEY_LAST_AT = "last_alert_at"
  private const val CHANNEL = "wifi_alerts"
  private const val NOTIFICATION_ID = 0x5e1
  const val ACTION_NETWORK = "com.sentinelvpn.WIFI_GUARD_NETWORK"
  const val EXTRA_CONNECT = "com.sentinelvpn.CONNECT_FROM_ALERT"
  /** One alert per network per 30 min, so roaming between access points does not spam. */
  const val REPEAT_AFTER_MS = 30L * 60 * 1000

  val supported: Boolean get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S

  enum class Security { OPEN, WEP, SECURE, UNKNOWN }

  /** Pure decision, unit-tested (WifiGuardTest). */
  fun shouldAlert(
    security: Security,
    tunnelState: String,
    networkId: String,
    lastNetworkId: String?,
    lastAlertAt: Long,
    now: Long,
  ): Boolean {
    if (security != Security.OPEN && security != Security.WEP) return false
    if (tunnelState == "up" || tunnelState == "connecting") return false
    return networkId != lastNetworkId || now - lastAlertAt >= REPEAT_AFTER_MS
  }

  fun securityOf(caps: NetworkCapabilities?): Security {
    if (caps == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return Security.UNKNOWN
    return when ((caps.transportInfo as? WifiInfo)?.currentSecurityType) {
      WifiInfo.SECURITY_TYPE_OPEN -> Security.OPEN
      WifiInfo.SECURITY_TYPE_WEP -> Security.WEP
      null, WifiInfo.SECURITY_TYPE_UNKNOWN -> Security.UNKNOWN
      else -> Security.SECURE
    }
  }

  fun isEnabled(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ENABLED, false)

  fun notificationsAllowed(ctx: Context): Boolean =
    NotificationManagerCompat.from(ctx).areNotificationsEnabled() &&
      (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

  fun setEnabled(ctx: Context, enabled: Boolean) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ENABLED, enabled).apply()
    if (enabled) register(ctx) else unregister(ctx)
  }

  /** Idempotent: re-registering the same PendingIntent replaces the previous request. */
  fun register(ctx: Context) {
    if (!supported || !isEnabled(ctx)) return
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    val request = NetworkRequest.Builder()
      .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
      .addCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN)
      .build()
    runCatching { cm.registerNetworkCallback(request, pendingIntent(ctx)) }
      .onFailure { Log.w(TAG, "register failed: ${it.javaClass.simpleName}") }
  }

  fun unregister(ctx: Context) {
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    runCatching { cm.unregisterNetworkCallback(pendingIntent(ctx)) }
    NotificationManagerCompat.from(ctx).cancel(NOTIFICATION_ID)
  }

  private fun pendingIntent(ctx: Context): PendingIntent {
    val intent = Intent(ctx, WifiGuardReceiver::class.java).setAction(ACTION_NETWORK)
    // Mutable: the system adds the Network extra when it fires.
    return PendingIntent.getBroadcast(ctx, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
  }

  fun onNetwork(ctx: Context, network: Network?) {
    if (!isEnabled(ctx) || network == null) return
    val cm = ctx.getSystemService(ConnectivityManager::class.java)
    val security = securityOf(cm.getNetworkCapabilities(network))
    TunnelController.init(ctx.applicationContext)
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val id = network.networkHandle.toString()
    val now = System.currentTimeMillis()
    if (!shouldAlert(security, TunnelController.status.tunnel, id, prefs.getString(KEY_LAST_NET, null), prefs.getLong(KEY_LAST_AT, 0), now)) return
    if (!notificationsAllowed(ctx)) return
    prefs.edit().putString(KEY_LAST_NET, id).putLong(KEY_LAST_AT, now).apply()
    notify(ctx)
  }

  private fun notify(ctx: Context) {
    val nm = ctx.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL, ctx.getString(R.string.wifi_channel), NotificationManager.IMPORTANCE_HIGH),
    )
    val open = PendingIntent.getActivity(
      ctx, 1, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE,
    )
    val connect = PendingIntent.getActivity(
      ctx, 2,
      Intent(ctx, MainActivity::class.java).putExtra(EXTRA_CONNECT, true)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE,
    )
    val n = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(R.drawable.ic_tile)
      .setContentTitle(ctx.getString(R.string.wifi_alert_title))
      .setContentText(ctx.getString(R.string.wifi_alert_body))
      .setStyle(NotificationCompat.BigTextStyle().bigText(ctx.getString(R.string.wifi_alert_body)))
      .setContentIntent(open)
      .addAction(0, ctx.getString(R.string.wifi_alert_connect), connect)
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
      .build()
    runCatching { NotificationManagerCompat.from(ctx).notify(NOTIFICATION_ID, n) }
  }

  /** "Connect" from the alert: the activity is foreground, so starting the VPN is allowed. */
  fun handleConnectIntent(ctx: Context, intent: Intent?) {
    if (intent?.getBooleanExtra(EXTRA_CONNECT, false) != true) return
    intent.removeExtra(EXTRA_CONNECT)
    NotificationManagerCompat.from(ctx).cancel(NOTIFICATION_ID)
    val store = TunnelController.store
    val id = store.lastProfileId()?.takeIf { store.get(it)?.complete == true }
      ?: store.list().firstOrNull { it.complete }?.id ?: return
    if (android.net.VpnService.prepare(ctx) != null) return // the app UI asks for permission
    TunnelController.connect(id) { }
  }
}

class WifiGuardReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      WifiGuard.ACTION_NETWORK -> {
        @Suppress("DEPRECATION")
        val network = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          intent.getParcelableExtra(ConnectivityManager.EXTRA_NETWORK, Network::class.java)
        } else {
          intent.getParcelableExtra(ConnectivityManager.EXTRA_NETWORK)
        }
        WifiGuard.onNetwork(context, network)
      }
    }
  }
}

/** Exported only for protected system broadcasts: the network registration does not survive them. */
class WifiGuardBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      WifiGuard.register(context)
    }
  }
}
