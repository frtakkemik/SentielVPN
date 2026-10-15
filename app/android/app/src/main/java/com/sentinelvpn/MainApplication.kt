package com.sentinelvpn

import android.app.Application
import android.os.Build
import java.io.File
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.sentinelvpn.vpn.SentinelVpnPackage
import com.sentinelvpn.vpn.TunnelController

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(SentinelVpnPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // The :stealth process only hosts the AmneziaWG engine (vpn/StealthService); it must not
    // start React or the WireGuard controller (a second Go runtime would crash it).
    if (!isMainProcess()) return
    // Initialized before React so an OS-initiated (always-on) VPN start works without the UI.
    TunnelController.init(this)
    loadReactNative(this)
  }

  private fun isMainProcess(): Boolean {
    val name = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      getProcessName()
    } else {
      runCatching { File("/proc/self/cmdline").readText().trimEnd('\u0000') }.getOrDefault(packageName)
    }
    return name == packageName
  }
}
