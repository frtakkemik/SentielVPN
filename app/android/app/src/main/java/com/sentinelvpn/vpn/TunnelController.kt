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
 * Process-wide owner of the single WireGuard tunnel.
 *
 * - All state-changing operations run on ONE serial executor, so concurrent
 *   connect/disconnect requests cannot interleave (no double-connect races).
 * - The tunnel lives as long as the process; JS can be torn down and rebuilt
 *   and simply re-reads [status].
 * - Status is only ever derived from what the WireGuard backend actually did.
 */
object TunnelController {
  private const val TAG = "SentinelTunnel"
  private const val TUNNEL_NAME = "sentinel"
  /** Time to wait for a first handshake before trying the next port. */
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

  private lateinit var appContext: Context
  lateinit var store: ProfileStore
    private set
  private val backend: GoBackend by lazy { GoBackend(appContext) }
  private val ops: ExecutorService = Executors.newSingleThreadExecutor { Thread(it, "sentinel-tunnel-ops") }
  private val probes: ExecutorService = Executors.newSingleThreadExecutor { Thread(it, "sentinel-probe") }
  private val listeners = CopyOnWriteArraySet<(Status) -> Unit>()

  private var seq = 0L
  @Volatile var status = Status(0, "down", "", "")
    private set
  @Volatile private var activeProfileId: String? = null
  @Volatile private var activeServerKey: Key? = null
  @Volatile private var activePort: Int? = null
  /** True while WE are taking the tunnel down, so the backend's DOWN callback is not misreported. */
  @Volatile private var expectingDown = false

  private val tunnel = object : Tunnel {
    override fun getName(): String = TUNNEL_NAME

    override fun onStateChange(newState: Tunnel.State) {
      // Called by GoBackend, including from VpnService.onDestroy when the OS revokes
      // the VPN (another VPN app, user revoked permission in settings).
      if (newState == Tunnel.State.DOWN && !expectingDown) {
        // Revoked by the user in system settings or taken over by another VPN app:
        // respect that decision and do not auto-resume on the next start.
        store.setWantConnected(false)
        activeProfileId = null
        activeServerKey = null
        activePort = null
        publish("down", "", VpnErrors.TUNNEL_STOPPED_EXTERNALLY)
      }
    }
  }

  @Synchronized
  fun init(context: Context) {
    if (::appContext.isInitialized) return
    appContext = context.applicationContext
    store = ProfileStore(appContext)
    // The OS can start our VpnService on its own (Always-on VPN, boot). Reconnect the last profile.
    GoBackend.setAlwaysOnCallback {
      val id = store.lastProfileId() ?: store.list().firstOrNull { it.complete }?.id
      if (id != null) connect(id) { err -> if (err != null) Log.w(TAG, "always-on start failed: ${err.code}") }
    }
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
        // Try the port that worked last time first, then the primary and alternate ports.
        // A port "works" when a WireGuard handshake completes; on port-filtered networks the
        // primary port gets no answer and an alternate (e.g. 443) does.
        val candidates = portCandidates(profileId, doc)
        var chosenPort: Int? = null
        for ((index, port) in candidates.withIndex()) {
          val config = buildConfig(profile.id, doc, port)
          // Switching profiles/ports makes GoBackend bring the old tunnel down first; that DOWN is ours.
          expectingDown = true
          try {
            backend.setState(tunnel, Tunnel.State.UP, config)
          } finally {
            expectingDown = false
          }
          activeServerKey = config.peers.first().publicKey
          activePort = port
          if (candidates.size == 1 || awaitHandshake(config.peers.first().publicKey)) {
            chosenPort = port
            break
          }
          Log.i(TAG, "no handshake on port candidate ${index + 1}/${candidates.size}")
        }
        chosenPort?.let { store.setPreferredPort(profileId, it) }
        activeProfileId = profileId
        store.setLastProfileId(profileId)
        store.setWantConnected(true)
        publish("up", profileId, "")
        done(null)
      } catch (e: Exception) {
        val err = toVpnException(e)
        Log.w(TAG, "connect failed: ${err.code}") // code only — never the config or exception text
        // GoBackend restores the previous tunnel on failure; report what is actually running.
        val stillUp = runCatching { backend.getState(tunnel) == Tunnel.State.UP }.getOrDefault(false)
        if (stillUp && activeProfileId != null) {
          publish("up", activeProfileId!!, err.code)
        } else {
          activeProfileId = null
          activeServerKey = null
          activePort = null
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
        expectingDown = true
        try {
          backend.setState(tunnel, Tunnel.State.DOWN, null)
        } finally {
          expectingDown = false
        }
        activeProfileId = null
        activeServerKey = null
        activePort = null
        publish("down", "", "")
        done(null)
      } catch (e: Exception) {
        val err = toVpnException(e)
        Log.w(TAG, "disconnect failed: ${err.code}")
        val stillUp = runCatching { backend.getState(tunnel) == Tunnel.State.UP }.getOrDefault(false)
        publish(if (stillUp) "up" else "down", if (stillUp) activeProfileId ?: "" else "", err.code)
        done(err)
      }
    }
  }

  fun diagnostics(done: (Diagnostics) -> Unit) {
    ops.execute {
      val st = status
      var handshake = 0L
      var rx = 0L
      var tx = 0L
      val serverKey = activeServerKey
      if (st.tunnel == "up" && serverKey != null) {
        runCatching { backend.getStatistics(tunnel).peer(serverKey) }.getOrNull()?.let {
          handshake = it.latestHandshakeEpochMillis
          rx = it.rxBytes
          tx = it.txBytes
        }
      }
      done(
        Diagnostics(
          tunnel = st.tunnel,
          activeProfileId = st.activeProfileId,
          lastHandshakeEpochMs = handshake,
          rxBytes = rx,
          txBytes = tx,
          alwaysOn = osFlag { backend.isAlwaysOn },
          lockdown = osFlag { backend.isLockdownEnabled },
          backendVersion = runCatching { backend.version }.getOrDefault(""),
          transport = if (st.tunnel == "up") activePort?.let { "WireGuard · UDP $it" } ?: "WireGuard" else "",
        ),
      )
    }
  }

  fun probe(done: (TunnelProbe.Result) -> Unit) {
    probes.execute {
      val id = activeProfileId
      val doc = id?.let { store.get(it)?.doc }
      val result = when {
        status.tunnel != "up" || doc == null -> TunnelProbe.Result(false, VpnErrors.PROBE_UNREACHABLE)
        doc.probe == null -> TunnelProbe.Result(false, VpnErrors.PROBE_NOT_CONFIGURED)
        else -> TunnelProbe.run(doc.probe, doc.ipv4Address)
      }
      done(result)
    }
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

  private fun portCandidates(profileId: String, doc: Provisioning.Doc): List<Int> {
    val all = (listOf(doc.endpoint.port) + doc.altPorts).distinct()
    val preferred = store.preferredPort(profileId)?.takeIf { it in all }
    return if (preferred == null) all else listOf(preferred) + (all - preferred)
  }

  /** Polls the backend until a handshake with [serverKey] completes or the wait expires. */
  private fun awaitHandshake(serverKey: Key): Boolean {
    val deadline = System.currentTimeMillis() + HANDSHAKE_WAIT_MS
    while (System.currentTimeMillis() < deadline) {
      val hs = runCatching { backend.getStatistics(tunnel).peer(serverKey)?.latestHandshakeEpochMillis }.getOrNull() ?: 0L
      if (hs > 0L) return true
      Thread.sleep(250)
    }
    return false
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
