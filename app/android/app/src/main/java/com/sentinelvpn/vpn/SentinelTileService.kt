package com.sentinelvpn.vpn

import android.app.PendingIntent
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.sentinelvpn.MainActivity
import com.sentinelvpn.R

/**
 * Quick Settings tile: one tap to connect/disconnect the last used server from the
 * notification shade. It reports only the tunnel state ("Tunnel on"), never
 * "protected"/"verified" — verification lives in the app where the evidence is shown.
 * Opens the app instead when there is no server or no VPN permission yet.
 */
class SentinelTileService : TileService() {
  private val listener: (TunnelController.Status) -> Unit = { refresh(it) }

  /** One operation at a time: a second tap before the first is applied must not undo it. */
  @Volatile private var busy = false

  override fun onStartListening() {
    super.onStartListening()
    TunnelController.init(applicationContext)
    TunnelController.addListener(listener)
    refresh(TunnelController.status)
  }

  override fun onStopListening() {
    TunnelController.removeListener(listener)
    super.onStopListening()
  }

  override fun onClick() {
    super.onClick()
    if (busy) return
    val st = TunnelController.status.tunnel
    if (st == "disconnecting") return
    if (st == "up" || st == "connecting") {
      busy = true
      showPending(R.string.tile_disconnecting)
      TunnelController.disconnect { busy = false }
      return
    }
    val store = TunnelController.store
    val id = store.lastProfileId()?.takeIf { store.get(it)?.complete == true }
      ?: store.list().firstOrNull { it.complete }?.id
    if (id == null || VpnService.prepare(this) != null) {
      openApp()
      return
    }
    busy = true
    showPending(R.string.tile_connecting)
    TunnelController.connect(id) { busy = false }
  }

  /** Immediate feedback; the real state replaces it as soon as the controller publishes. */
  private fun showPending(subtitle: Int) {
    val tile = qsTile ?: return
    tile.state = Tile.STATE_UNAVAILABLE
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) tile.subtitle = getString(subtitle)
    tile.updateTile()
  }

  private fun openApp() {
    val intent = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE))
    } else {
      @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated")
      startActivityAndCollapse(intent)
    }
  }

  private fun refresh(s: TunnelController.Status) {
    val tile = qsTile ?: return
    tile.state = when (s.tunnel) {
      "up", "connecting" -> Tile.STATE_ACTIVE
      else -> Tile.STATE_INACTIVE
    }
    tile.label = getString(R.string.tile_label)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = getString(
        when (s.tunnel) {
          "up" -> R.string.tile_on
          "connecting" -> R.string.tile_connecting
          "disconnecting" -> R.string.tile_disconnecting
          else -> R.string.tile_off
        },
      )
    }
    tile.updateTile()
  }
}
