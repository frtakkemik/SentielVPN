package com.sentinelvpn.vpn

import android.app.Service
import android.content.Intent
import android.os.Binder
import android.os.IBinder
import android.os.Parcel
import android.os.Process
import android.util.Log

/**
 * Hosts the AmneziaWG transport in the `:stealth` process (declared in the manifest,
 * together with the library's VpnService). Keeping it out of the main process is what
 * lets the official WireGuard library stay the default engine: two embedded Go runtimes
 * cannot share a process.
 *
 * Only our own app may call it: the service is not exported and every transaction
 * checks the caller UID. The private key arrives in a Parcel from the main process of
 * the same app (it never leaves the device) and is wiped right after use.
 *
 * If the main process dies, the tunnel is taken down too, matching the WireGuard path
 * (the VPN dies with the process; auto-resume / always-on bring it back).
 */
class StealthService : Service() {
  private val lock = Any()
  private lateinit var transport: AwgTransport
  private var events: IBinder? = null
  private val mainDied = IBinder.DeathRecipient {
    synchronized(lock) {
      events = null
      runCatching { transport.down() }
    }
    stopSelf()
  }

  override fun onCreate() {
    super.onCreate()
    transport = AwgTransport(applicationContext) { notifyExternalDown() }
  }

  override fun onBind(intent: Intent): IBinder = binder

  override fun onDestroy() {
    synchronized(lock) { runCatching { transport.down() } }
    super.onDestroy()
  }

  private fun notifyExternalDown() {
    val target = events ?: return
    val data = Parcel.obtain()
    try {
      data.writeInterfaceToken(StealthProtocol.EVENTS_DESCRIPTOR)
      target.transact(StealthProtocol.EVENT_DOWN, data, null, IBinder.FLAG_ONEWAY)
    } catch (e: Exception) {
      Log.w(TAG, "could not report external down")
    } finally {
      data.recycle()
    }
  }

  private val binder = object : Binder() {
    override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
      if (code == INTERFACE_TRANSACTION) return super.onTransact(code, data, reply, flags)
      if (Binder.getCallingUid() != Process.myUid()) return false
      data.enforceInterface(StealthProtocol.DESCRIPTOR)
      synchronized(lock) {
        when (code) {
          StealthProtocol.REGISTER -> {
            val b = data.readStrongBinder()
            events?.let { runCatching { it.unlinkToDeath(mainDied, 0) } }
            events = b
            b?.linkToDeath(mainDied, 0)
            reply?.writeNoException()
          }
          StealthProtocol.UP -> {
            val key = data.createByteArray() ?: ByteArray(0)
            try {
              transport.up(key, StealthProtocol.readParams(data))
              reply?.writeNoException()
              reply?.writeString(null)
            } catch (e: Exception) {
              val err = toVpnException(e)
              Log.w(TAG, "stealth up failed: ${err.code}") // code only, never config/key material
              reply?.writeNoException()
              reply?.writeString(err.code)
            } finally {
              key.fill(0)
            }
          }
          StealthProtocol.DOWN -> {
            try {
              transport.down()
              reply?.writeNoException()
              reply?.writeString(null)
            } catch (e: Exception) {
              reply?.writeNoException()
              reply?.writeString(toVpnException(e).code)
            }
          }
          StealthProtocol.STATE -> {
            reply?.writeNoException()
            reply?.writeInt(if (transport.isUp) 1 else 0)
          }
          StealthProtocol.STATS -> {
            val s = transport.stats(data.readString() ?: "")
            reply?.writeNoException()
            reply?.writeInt(if (s != null) 1 else 0)
            if (s != null) {
              reply?.writeLong(s.first)
              reply?.writeLong(s.second)
              reply?.writeLong(s.third)
            }
          }
          StealthProtocol.VERSION -> {
            reply?.writeNoException()
            reply?.writeString(transport.version())
          }
          else -> return super.onTransact(code, data, reply, flags)
        }
      }
      return true
    }
  }

  private fun toVpnException(e: Exception): VpnException = when (e) {
    is VpnException -> e
    is org.amnezia.awg.backend.BackendException -> when (e.reason) {
      org.amnezia.awg.backend.BackendException.Reason.VPN_NOT_AUTHORIZED -> VpnException(VpnErrors.NOT_AUTHORIZED)
      org.amnezia.awg.backend.BackendException.Reason.DNS_RESOLUTION_FAILURE -> VpnException(VpnErrors.DNS_RESOLUTION_FAILURE)
      else -> VpnException(VpnErrors.TUNNEL_START_FAILED, e.reason.name)
    }
    is org.amnezia.awg.config.BadConfigException, is org.amnezia.awg.config.ParseException,
    is org.amnezia.awg.crypto.KeyFormatException -> VpnException(VpnErrors.INVALID_CONFIG)
    else -> VpnException(VpnErrors.UNKNOWN, e.javaClass.simpleName)
  }

  companion object {
    private const val TAG = "SentinelStealth"
  }
}

/** Wire format shared by [StealthService] and [RemoteAwgTransport]. Same APK on both ends. */
internal object StealthProtocol {
  const val DESCRIPTOR = "com.sentinelvpn.vpn.Stealth"
  const val EVENTS_DESCRIPTOR = "com.sentinelvpn.vpn.StealthEvents"
  const val REGISTER = IBinder.FIRST_CALL_TRANSACTION
  const val UP = IBinder.FIRST_CALL_TRANSACTION + 1
  const val DOWN = IBinder.FIRST_CALL_TRANSACTION + 2
  const val STATE = IBinder.FIRST_CALL_TRANSACTION + 3
  const val STATS = IBinder.FIRST_CALL_TRANSACTION + 4
  const val VERSION = IBinder.FIRST_CALL_TRANSACTION + 5
  const val EVENT_DOWN = IBinder.FIRST_CALL_TRANSACTION

  fun writeParams(out: Parcel, p: AwgTransport.Params) {
    out.writeString(p.serverPublicKey)
    out.writeString(p.endpoint)
    out.writeInt(p.mtu)
    out.writeInt(p.persistentKeepalive)
    out.writeStringList(p.addresses)
    out.writeStringList(p.dns)
    intArrayOf(p.jc, p.jmin, p.jmax, p.s1, p.s2, p.s3, p.s4).forEach(out::writeInt)
    listOf(p.h1, p.h2, p.h3, p.h4).forEach(out::writeString)
  }

  fun readParams(src: Parcel): AwgTransport.Params {
    val serverPublicKey = src.readString() ?: throw VpnException(VpnErrors.INVALID_CONFIG)
    val endpoint = src.readString() ?: throw VpnException(VpnErrors.INVALID_CONFIG)
    val mtu = src.readInt()
    val keepalive = src.readInt()
    val addresses = src.createStringArrayList() ?: throw VpnException(VpnErrors.INVALID_CONFIG)
    val dns = src.createStringArrayList() ?: throw VpnException(VpnErrors.INVALID_CONFIG)
    val ints = IntArray(7) { src.readInt() }
    val h = List(4) { src.readString() ?: throw VpnException(VpnErrors.INVALID_CONFIG) }
    return AwgTransport.Params(
      serverPublicKey, endpoint, mtu, keepalive, addresses, dns,
      ints[0], ints[1], ints[2], ints[3], ints[4], ints[5], ints[6],
      h[0], h[1], h[2], h[3],
    )
  }
}
