package com.sentinelvpn.vpn

import android.content.Context
import android.net.VpnService
import android.os.Build
import android.util.Log
import com.wireguard.android.backend.BackendException
import com.wireguard.android.backend.GoBackend
import com.wireguard.android.backend.Tunnel
import com.wireguard.config.BadConfigException
import com.wireguard.config.Config
import com.wireguard.config.InetAddresses
import com.wireguard.config.InetEndpoint
import com.wireguard.config.InetNetwork
import com.wireguard.config.Interface
import com.wireguard.config.ParseException
import com.wireguard.config.Peer
import com.wireguard.crypto.Key
import com.wireguard.crypto.KeyFormatException
import com.wireguard.crypto.KeyPair
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeoutException

/**
 * Process-wide owner of the single VPN tunnel.
 *
 * - All state-changing operations run on ONE serial executor, so concurrent
 *   connect/disconnect requests cannot interleave (no double-connect races).
 * - The tunnel lives as long as the process; JS can be torn down and rebuilt
 *   and simply re-reads [status].
 * - Status is only ever derived from what the backend actually did.
 * - Transports (ADR 0004): official WireGuard on the primary and alternate ports, then
 *   AmneziaWG (obfuscated) when the server offers it. A transport "works" when a
 *   handshake completes; the last working one is tried first next time.
 */
object TunnelController {
  private const val TAG = "SentinelTunnel"
  private const val TUNNEL_NAME = "sentinel"
  /** Time to wait for a first handshake before trying the next transport. */
  private const val HANDSHAKE_WAIT_MS = 5_000L

  data class Status(val seq: Long, val tunnel: String, val activeProfileId: String, val errorCode: String)

  data class Diagnostics(
    val tunnel: String,
    val activeProfileId: String,
    val lastHandshakeEpochMs: Long,
    val rxBytes: Long,
    val txBytes: Long,
    val alwaysOn: String,
    val lockdown: String,
    val backendVersion: String,
    /** Human-readable transport, e.g. "WireGuard · UDP 443"; "" when down. */
    val transport: String,
  )

  /** One way of reaching the server. [key] is persisted as the preferred transport. */
  private sealed class Candidate(val port: Int) {
    abstract val key: String
    abstract val label: String

    class Wg(port: Int) : Candidate(port) {
      override val key get() = "wg:$port"
      override val label get() = "WireGuard · UDP $port"
    }

    class Awg(port: Int) : Candidate(port) {
      override val key get() = "awg:$port"
      override val label get() = "AmneziaWG · UDP $port"
    }
  }

  private lateinit var appContext: Context
  lateinit var store: ProfileStore
    private set
  lateinit var history: HistoryStore
    private set
  private val backend: GoBackend by lazy { GoBackend(appContext) }
  // AmneziaWG lives in the :stealth process (two Go runtimes cannot share one process).
  private val awg: RemoteAwgTransport by lazy { RemoteAwgTransport(appContext) { onExternalDown() } }
  private val ops: ExecutorService = Executors.newSingleThreadExecutor { Thread(it, "sentinel-tunnel-ops") }
  private val probes: ExecutorService = Executors.newSingleThreadExecutor { Thread(it, "sentinel-probe") }
  private val listeners = CopyOnWriteArraySet<(Status) -> Unit>()

  private var seq = 0L
  @Volatile var status = Status(0, "down", "", "")
    private set
  @Volatile private var activeProfileId: String? = null
  @Volatile private var activeCandidate: Candidate? = null
  /** True while WE are taking the WireGuard tunnel down, so its DOWN callback is not misreported. */
  @Volatile private var expectingDown = false

  private val tunnel = object : Tunnel {
    override fun getName(): String = TUNNEL_NAME

    override fun onStateChange(newState: Tunnel.State) {
      // Called by GoBackend, including from VpnService.onDestroy when the OS revokes
      // the VPN (another VPN app, user revoked permission in settings).
      if (newState == Tunnel.State.DOWN && !expectingDown) onExternalDown()
    }
  }

  /** Revoked by the user or taken over by another VPN app: respect it, don't auto-resume. */
  private fun onExternalDown() {
    store.setWantConnected(false)
    history.record("down_external", activeProfileId ?: "")
    activeProfileId = null
    activeCandidate = null
    publish("down", "", VpnErrors.TUNNEL_STOPPED_EXTERNALLY)
  }

  @Synchronized
  fun init(context: Context) {
    if (::appContext.isInitialized) return
    appContext = context.applicationContext
    store = ProfileStore(appContext)
    history = HistoryStore(appContext)
    // If a session was open when the process died, its end time is unknown; the timeline says so.
    history.record("app_start")
    // The OS can start either VpnService on its own (Always-on VPN, boot). Reconnect the last profile.
    val alwaysOn = {
      val id = store.lastProfileId() ?: store.list().firstOrNull { it.complete }?.id
      if (id != null) history.record("always_on", id)
      if (id != null) connect(id) { err -> if (err != null) Log.w(TAG, "always-on start failed: ${err.code}") }
    }
    // Only the WireGuard VpnService is registered for always-on; the AmneziaWG one has no
    // VpnService intent filter (manifest), so the OS always starts here and we pick the transport.
    GoBackend.setAlwaysOnCallback { alwaysOn() }
    // Re-arm the untrusted Wi-Fi alert (its OS registration is lost on reboot/update/force-stop).
    WifiGuard.register(appContext)
    resumeIfWanted()
  }

  /**
   * The VPN dies with our process (crash, low-memory kill, force-stop). If the user
   * had not chosen to disconnect, bring protection back as soon as the process runs
   * again. Only when the OS VPN permission is still ours; never prompts.
   */
  private fun resumeIfWanted() {
    val id = store.lastProfileId() ?: return
    if (!store.wantConnected()) return
    if (VpnService.prepare(appContext) != null) {
      store.setWantConnected(false)
      return
    }
    connect(id) { err -> if (err != null) Log.w(TAG, "auto-resume failed: ${err.code}") }
  }

  fun addListener(listener: (Status) -> Unit) = listeners.add(listener)

  fun removeListener(listener: (Status) -> Unit) = listeners.remove(listener)

  @Synchronized
  private fun publish(tunnelState: String, profileId: String, errorCode: String) {
    status = Status(++seq, tunnelState, profileId, errorCode)
    val snapshot = status
    listeners.forEach { runCatching { it(snapshot) } }
  }

  fun connect(profileId: String, done: (VpnException?) -> Unit) {
    ops.execute {
      // Always-on and auto-resume can both fire on process start; the second is a no-op.
      if (status.tunnel == "up" && activeProfileId == profileId) {
        done(null)
        return@execute
      }
      try {
        val profile = store.get(profileId) ?: throw VpnException(VpnErrors.PROFILE_NOT_FOUND)
        val doc = profile.doc ?: throw VpnException(VpnErrors.PROFILE_INCOMPLETE)
        if (VpnService.prepare(appContext) != null) throw VpnException(VpnErrors.NOT_AUTHORIZED)

        publish("connecting", profileId, "")
        val candidates = candidates(profileId, doc)
        if (candidates.isEmpty()) throw VpnException(VpnErrors.INVALID_CONFIG, "no transport")
        var chosen: Candidate? = null
        for ((index, candidate) in candidates.withIndex()) {
          bringUp(profileId, doc, candidate)
          if (candidates.size == 1 || awaitHandshake(doc, candidate)) {
            chosen = candidate
            break
          }
          Log.i(TAG, "no handshake on transport candidate ${index + 1}/${candidates.size}")
        }
        chosen?.let { store.setPreferredTransport(profileId, it.key) }
        activeProfileId = profileId
        store.setLastProfileId(profileId)
        store.setWantConnected(true)
        history.record("up", profileId, activeCandidate?.label ?: "")
        publish("up", profileId, "")
        done(null)
      } catch (e: Exception) {
        val err = toVpnException(e)
        Log.w(TAG, "connect failed: ${err.code}") // code only — never the config or exception text
        history.record("connect_failed", profileId, err.code)
        val stillUp = isAnyUp()
        if (stillUp && activeProfileId != null) {
          publish("up", activeProfileId!!, err.code)
        } else {
          activeProfileId = null
          activeCandidate = null
          publish("down", "", err.code)
        }
        done(err)
      }
    }
  }

  fun disconnect(done: (VpnException?) -> Unit) {
    ops.execute {
      // An explicit disconnect is the user's choice: do not auto-resume later.
      store.setWantConnected(false)
      try {
        publish("disconnecting", activeProfileId ?: "", "")
        downAll()
        history.record("down_user", activeProfileId ?: "")
        activeProfileId = null
        activeCandidate = null
        publish("down", "", "")
        done(null)
      } catch (e: Exception) {
        val err = toVpnException(e)
        Log.w(TAG, "disconnect failed: ${err.code}")
        val stillUp = isAnyUp()
        publish(if (stillUp) "up" else "down", if (stillUp) activeProfileId ?: "" else "", err.code)
        done(err)
      }
    }
  }

  fun diagnostics(done: (Diagnostics) -> Unit) {
    ops.execute {
      val st = status
      val candidate = activeCandidate
      val doc = activeProfileId?.let { store.get(it)?.doc }
      var stats: Triple<Long, Long, Long>? = null
      if (st.tunnel == "up" && candidate != null && doc != null) stats = statsFor(doc, candidate)
      val awgActive = candidate is Candidate.Awg
      done(
        Diagnostics(
          tunnel = st.tunnel,
          activeProfileId = st.activeProfileId,
          lastHandshakeEpochMs = stats?.first ?: 0L,
          rxBytes = stats?.second ?: 0L,
          txBytes = stats?.third ?: 0L,
          // Always-on/lockdown flags come from whichever VpnService is running; the
          // WireGuard one reports "unknown" while AmneziaWG carries the tunnel.
          alwaysOn = if (awgActive) "unknown" else osFlag { backend.isAlwaysOn },
          lockdown = if (awgActive) "unknown" else osFlag { backend.isLockdownEnabled },
          backendVersion = if (awgActive) awg.version() else runCatching { backend.version }.getOrDefault(""),
          transport = if (st.tunnel == "up") candidate?.label ?: "WireGuard" else "",
        ),
      )
    }
  }

  fun probe(done: (TunnelProbe.Result) -> Unit) {
    probes.execute {
      val id = activeProfileId
      val doc = id?.let { store.get(it)?.doc }
      val candidate = activeCandidate
      // Each transport has its own tunnel subnet and probe address.
      val (probeTarget, expectedIp) = when {
        doc == null -> null to ""
        candidate is Candidate.Awg && doc.awg != null -> doc.awg.probe to doc.awg.ipv4Address
        else -> doc.probe to doc.ipv4Address
      }
      val result = when {
        status.tunnel != "up" || doc == null -> TunnelProbe.Result(false, VpnErrors.PROBE_UNREACHABLE)
        probeTarget == null -> TunnelProbe.Result(false, VpnErrors.PROBE_NOT_CONFIGURED)
        else -> TunnelProbe.run(probeTarget, expectedIp)
      }
      done(result)
    }
  }

  /** "auto" or "stealth" — see ProfileStore.transportMode. */
  fun setTransportMode(profileId: String, mode: String) = store.setTransportMode(profileId, mode)

  // ---------------- transports ----------------

  private fun candidates(profileId: String, doc: Provisioning.Doc): List<Candidate> {
    val wg = (listOf(doc.endpoint.port) + doc.altPorts).distinct().map { Candidate.Wg(it) }
    val obfuscated = listOfNotNull(doc.awg?.let { Candidate.Awg(it.port) })
    val all = if (store.transportMode(profileId) == "stealth" && obfuscated.isNotEmpty()) obfuscated else wg + obfuscated
    val preferred = store.preferredTransport(profileId)?.let { key -> all.firstOrNull { it.key == key } }
    return if (preferred == null) all else listOf(preferred) + all.filter { it.key != preferred.key }
  }

  /** Brings up [candidate], tearing down whichever other transport is running first. */
  private fun bringUp(profileId: String, doc: Provisioning.Doc, candidate: Candidate) {
    when (candidate) {
      is Candidate.Wg -> {
        if (awg.isUp) awg.down()
        val config = buildConfig(profileId, doc, candidate.port)
        // Switching ports makes GoBackend bring the old tunnel down first; that DOWN is ours.
        expectingDown = true
        try {
          backend.setState(tunnel, Tunnel.State.UP, config)
        } finally {
          expectingDown = false
        }
      }
      is Candidate.Awg -> {
        wgDown()
        val keyBytes = store.privateKeyBytes(profileId)
        try {
          awg.up(keyBytes, AwgTransport.Params.of(doc, doc.awg ?: throw VpnException(VpnErrors.INVALID_CONFIG)))
        } finally {
          keyBytes.fill(0)
        }
      }
    }
    activeCandidate = candidate
  }

  private fun wgDown() {
    expectingDown = true
    try {
      backend.setState(tunnel, Tunnel.State.DOWN, null)
    } finally {
      expectingDown = false
    }
  }

  private fun downAll() {
    wgDown()
    awg.down()
  }

  private fun isAnyUp(): Boolean =
    runCatching { backend.getState(tunnel) == Tunnel.State.UP }.getOrDefault(false) || awg.isUp

  private fun statsFor(doc: Provisioning.Doc, candidate: Candidate): Triple<Long, Long, Long>? = when (candidate) {
    is Candidate.Wg -> runCatching {
      backend.getStatistics(tunnel).peer(Key.fromBase64(doc.serverPublicKey))
        ?.let { Triple(it.latestHandshakeEpochMillis, it.rxBytes, it.txBytes) }
    }.getOrNull()
    is Candidate.Awg -> awg.stats(doc.serverPublicKey)
  }

  /** Polls the active transport until a handshake completes or the wait expires. */
  private fun awaitHandshake(doc: Provisioning.Doc, candidate: Candidate): Boolean {
    val deadline = System.currentTimeMillis() + HANDSHAKE_WAIT_MS
    while (System.currentTimeMillis() < deadline) {
      if ((statsFor(doc, candidate)?.first ?: 0L) > 0L) return true
      Thread.sleep(250)
    }
    return false
  }

  /** VpnService.isAlwaysOn/isLockdownEnabled exist from API 29; the service must be running. */
  private fun osFlag(read: () -> Boolean): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "unknown"
    return try {
      if (read()) "on" else "off"
    } catch (e: TimeoutException) {
      "unknown"
    } catch (e: Exception) {
      "unknown"
    }
  }

  private fun buildConfig(profileId: String, doc: Provisioning.Doc, port: Int): Config {
    val iface = Interface.Builder().apply {
      setKeyPair(KeyPair(store.privateKey(profileId)))
      doc.addresses.forEach { addAddress(InetNetwork.parse(it)) }
      doc.dns.forEach { addDnsServer(InetAddresses.parse(it)) }
      setMtu(doc.mtu)
    }.build()
    val peer = Peer.Builder().apply {
      setPublicKey(Key.fromBase64(doc.serverPublicKey))
      setEndpoint(InetEndpoint.parse(doc.endpoint.copy(port = port).toEndpointString()))
      // Full tunnel for both families, always. With no IPv6 address assigned, IPv6
      // traffic is still captured by the tunnel (and dropped) instead of leaking.
      addAllowedIp(InetNetwork.parse("0.0.0.0/0"))
      addAllowedIp(InetNetwork.parse("::/0"))
      if (doc.persistentKeepalive > 0) setPersistentKeepalive(doc.persistentKeepalive)
    }.build()
    return Config.Builder().setInterface(iface).addPeer(peer).build()
  }

  private fun toVpnException(e: Exception): VpnException = when (e) {
    is VpnException -> e
    is BackendException -> when (e.reason) {
      BackendException.Reason.VPN_NOT_AUTHORIZED -> VpnException(VpnErrors.NOT_AUTHORIZED)
      BackendException.Reason.DNS_RESOLUTION_FAILURE -> VpnException(VpnErrors.DNS_RESOLUTION_FAILURE)
      else -> VpnException(VpnErrors.TUNNEL_START_FAILED, e.reason.name)
    }
    is BadConfigException, is ParseException, is KeyFormatException -> VpnException(VpnErrors.INVALID_CONFIG)
    else -> VpnException(VpnErrors.UNKNOWN, e.javaClass.simpleName)
  }
}
