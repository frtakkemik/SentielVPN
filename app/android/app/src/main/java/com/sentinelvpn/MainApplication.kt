package com.sentinelvpn

import android.app.Application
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
    // Initialized before React so an OS-initiated (always-on) VPN start works without the UI.
    TunnelController.init(this)
    loadReactNative(this)
  }
}
