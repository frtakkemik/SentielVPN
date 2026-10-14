package com.sentinelvpn.vpn

import org.json.JSONObject
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.Socket

/**
 * In-tunnel verification probe (protocol "SENTINEL-PROBE 1", see server/README).
 *
 * The probe service listens only on the server's tunnel address. Reaching it and
 * having the server echo back our own tunnel IP proves that packets from this
 * app traversed the WireGuard tunnel and were authenticated as our peer
 * (WireGuard cryptokey routing binds the source IP to our key).
 *
 * It does NOT independently prove the public egress IP: the egress value is
 * what the server reports about itself. An independent external check is a
 * later milestone and the UI says so.
 */
object TunnelProbe {
  private const val TIMEOUT_MS = 4_000
  private const val MAX_RESPONSE = 1024

  data class Result(
    val ok: Boolean,
    val errorCode: String,
    val clientTunnelIp: String = "",
    val serverEgressIpv4: String = "",
    val serverEgressIpv6: String = "",
    val rttMs: Double = 0.0,
    val checkedAtEpochMs: Long = System.currentTimeMillis(),
  )

  fun run(probe: Provisioning.HostPort, expectedTunnelIp: String): Result {
    // Stamped at START so a result cannot be credited to a session that began later.
    val startedAt = System.currentTimeMillis()
    val started = System.nanoTime()
    val response = try {
      Socket().use { socket ->
        // Literal IPv4 only (validated) — no DNS lookup happens here.
        socket.connect(InetSocketAddress(probe.host, probe.port), TIMEOUT_MS)
        socket.soTimeout = TIMEOUT_MS
        socket.getOutputStream().apply {
          write("SENTINEL-PROBE 1\n".toByteArray(Charsets.US_ASCII))
          flush()
        }
        readLine(socket.getInputStream())
      }
    } catch (e: Exception) {
      return Result(ok = false, errorCode = VpnErrors.PROBE_UNREACHABLE, checkedAtEpochMs = startedAt)
    }
    val rttMs = (System.nanoTime() - started) / 1_000_000.0

    val json = try {
      JSONObject(response)
    } catch (e: Exception) {
      return Result(ok = false, errorCode = VpnErrors.PROBE_MISMATCH, checkedAtEpochMs = startedAt)
    }
    val clientIp = json.optString("clientIp")
    if (json.optInt("v", -1) != 1 || clientIp != expectedTunnelIp) {
      return Result(
        ok = false,
        errorCode = VpnErrors.PROBE_MISMATCH,
        clientTunnelIp = sanitizeIp(clientIp),
        checkedAtEpochMs = startedAt,
      )
    }
    return Result(
      ok = true,
      errorCode = "",
      clientTunnelIp = clientIp,
      serverEgressIpv4 = sanitizeIp(json.optString("egressIpv4")),
      serverEgressIpv6 = sanitizeIp(json.optString("egressIpv6")),
      rttMs = rttMs,
      checkedAtEpochMs = startedAt,
    )
  }

  /** Only pass through well-formed IP literals so a hostile server cannot inject arbitrary UI text. */
  private fun sanitizeIp(s: String): String =
    if (Provisioning.isIpv4(s) || Provisioning.isIpv6(s)) s else ""

  private fun readLine(input: InputStream): String {
    val buf = ByteArray(MAX_RESPONSE)
    var n = 0
    while (n < MAX_RESPONSE) {
      val b = input.read()
      if (b == -1 || b == '\n'.code) break
      buf[n++] = b.toByte()
    }
    return String(buf, 0, n, Charsets.UTF_8)
  }
}
