package com.sentinelvpn.vpn

import com.sentinelvpn.vpn.WifiGuard.Security
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WifiGuardTest {
  private val now = 10_000_000L
  private fun alert(sec: Security, tunnel: String = "down", last: String? = null, lastAt: Long = 0) =
    WifiGuard.shouldAlert(sec, tunnel, "net-1", last, lastAt, now)

  @Test fun alertsOnOpenAndWepWhileUnprotected() {
    assertTrue(alert(Security.OPEN))
    assertTrue(alert(Security.WEP))
  }

  @Test fun quietOnSecureOrUnknownNetworks() {
    assertFalse(alert(Security.SECURE))
    assertFalse(alert(Security.UNKNOWN)) // never guess
  }

  @Test fun quietWhileTheTunnelIsUpOrComing() {
    assertFalse(alert(Security.OPEN, tunnel = "up"))
    assertFalse(alert(Security.OPEN, tunnel = "connecting"))
  }

  @Test fun onceperNetworkUntilTheRepeatWindowPasses() {
    assertFalse(alert(Security.OPEN, last = "net-1", lastAt = now - 60_000))
    assertTrue(alert(Security.OPEN, last = "net-1", lastAt = now - WifiGuard.REPEAT_AFTER_MS))
    assertTrue(alert(Security.OPEN, last = "net-0", lastAt = now - 60_000))
  }
}
