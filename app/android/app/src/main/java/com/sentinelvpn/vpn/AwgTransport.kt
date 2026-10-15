package com.sentinelvpn.vpn

import android.content.Context
import org.amnezia.awg.backend.GoBackend
import org.amnezia.awg.backend.Tunnel
import org.amnezia.awg.config.Config
import org.amnezia.awg.config.InetAddresses
import org.amnezia.awg.config.InetEndpoint
import org.amnezia.awg.config.InetNetwork
import org.amnezia.awg.config.Interface
import org.amnezia.awg.config.Peer
import org.amnezia.awg.crypto.Key
import org.amnezia.awg.crypto.KeyPair

/**
 * AmneziaWG transport (blocking-resistant mode, ADR 0004).
 *
 * Same Noise_IK crypto and the same device key pair as the WireGuard transport; only
 * the packet shape differs (junk packets, padded sizes, randomized header values).
 *
 * Runs ONLY inside the `:stealth` process (see [StealthService]): libawg-go.so and the
 * official libwg-go.so each embed a Go runtime, and two Go runtimes in one process
 * crash (verified on device). The main process talks to it through [RemoteAwgTransport].
 * Callers must serialize access.
 */
internal class AwgTransport(private val context: Context, onExternalDown: () -> Unit) {
  /** Everything the tunnel needs except the private key, already validated by [Provisioning]. */
  data class Params(
    val serverPublicKey: String,
    /** host:port with the AmneziaWG port. */
    val endpoint: String,
    val mtu: Int,
    val persistentKeepalive: Int,
    val addresses: List<String>,
    val dns: List<String>,
    val jc: Int,
    val jmin: Int,
    val jmax: Int,
    val s1: Int,
    val s2: Int,
    val s3: Int,
    val s4: Int,
    val h1: String,
    val h2: String,
    val h3: String,
    val h4: String,
  ) {
    companion object {
      fun of(doc: Provisioning.Doc, awg: Provisioning.Awg) = Params(
        serverPublicKey = doc.serverPublicKey,
        endpoint = doc.endpoint.copy(port = awg.port).toEndpointString(),
        mtu = doc.mtu,
        persistentKeepalive = doc.persistentKeepalive,
        addresses = awg.addresses,
        dns = awg.dns,
        jc = awg.jc, jmin = awg.jmin, jmax = awg.jmax,
        s1 = awg.s1, s2 = awg.s2, s3 = awg.s3, s4 = awg.s4,
        h1 = awg.h1, h2 = awg.h2, h3 = awg.h3, h4 = awg.h4,
      )
    }
  }

  @Volatile var expectingDown = false

  private val tunnel = object : Tunnel {
    override fun getName(): String = "sentinel"

    override fun onStateChange(newState: Tunnel.State) {
      if (newState == Tunnel.State.DOWN && !expectingDown) onExternalDown()
    }
  }

  private val backend: GoBackend by lazy { GoBackend(context) }
  private var loaded = false

  val isUp: Boolean get() = loaded && runCatching { backend.getState(tunnel) == Tunnel.State.UP }.getOrDefault(false)

  fun up(privateKeyBytes: ByteArray, p: Params) {
    loaded = true
    val iface = Interface.Builder().apply {
      setKeyPair(KeyPair(Key.fromBytes(privateKeyBytes)))
      p.addresses.forEach { addAddress(InetNetwork.parse(it)) }
      p.dns.forEach { addDnsServer(InetAddresses.parse(it)) }
      setMtu(p.mtu)
      setJunkPacketCount(p.jc)
      setJunkPacketMinSize(p.jmin)
      setJunkPacketMaxSize(p.jmax)
      setInitPacketJunkSize(p.s1)
      setResponsePacketJunkSize(p.s2)
      setCookieReplyPacketJunkSize(p.s3)
      setTransportPacketJunkSize(p.s4)
      setInitPacketMagicHeader(p.h1)
      setResponsePacketMagicHeader(p.h2)
      setUnderloadPacketMagicHeader(p.h3)
      setTransportPacketMagicHeader(p.h4)
    }.build()
    val peer = Peer.Builder().apply {
      setPublicKey(Key.fromBase64(p.serverPublicKey))
      setEndpoint(InetEndpoint.parse(p.endpoint))
      // Full tunnel for both families, always (see Provisioning).
      addAllowedIp(InetNetwork.parse("0.0.0.0/0"))
      addAllowedIp(InetNetwork.parse("::/0"))
      if (p.persistentKeepalive > 0) setPersistentKeepalive(p.persistentKeepalive)
    }.build()
    expectingDown = true
    try {
      backend.setState(tunnel, Tunnel.State.UP, Config.Builder().setInterface(iface).addPeer(peer).build())
    } finally {
      expectingDown = false
    }
  }

  fun down() {
    if (!loaded) return
    expectingDown = true
    try {
      backend.setState(tunnel, Tunnel.State.DOWN, null)
    } finally {
      expectingDown = false
    }
  }

  /** (latestHandshakeEpochMillis, rx, tx) for the server peer, or null. */
  fun stats(serverPublicKeyB64: String): Triple<Long, Long, Long>? = runCatching {
    backend.getStatistics(tunnel).peer(Key.fromBase64(serverPublicKeyB64))
      ?.let { Triple(it.latestHandshakeEpochMillis, it.rxBytes, it.txBytes) }
  }.getOrNull()

  fun version(): String = runCatching { backend.version }.getOrDefault("")
}
