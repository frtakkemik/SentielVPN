package com.sentinelvpn.vpn

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Binder
import android.os.IBinder
import android.os.Parcel
import android.os.Process
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Main-process handle to the AmneziaWG transport running in the `:stealth` process
 * ([StealthService]). Same surface as [AwgTransport]; must only be called from
 * TunnelController's serial executor (never the main thread: binding waits for
 * onServiceConnected, which is delivered on the main thread).
 *
 * The stealth process is started only when the obfuscated transport is actually used
 * and released again on [down].
 */
internal class RemoteAwgTransport(private val context: Context, private val onExternalDown: () -> Unit) {
  @Volatile private var remote: IBinder? = null
  @Volatile private var connection: ServiceConnection? = null
  /** True while we believe the remote tunnel is up; a dead stealth process then means "down". */
  @Volatile private var believedUp = false

  private val events = object : Binder() {
    override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
      if (code == INTERFACE_TRANSACTION) return super.onTransact(code, data, reply, flags)
      if (Binder.getCallingUid() != Process.myUid()) return false
      data.enforceInterface(StealthProtocol.EVENTS_DESCRIPTOR)
      if (code == StealthProtocol.EVENT_DOWN) reportDown()
      return true
    }
  }

  private fun reportDown() {
    if (!believedUp) return
    believedUp = false
    onExternalDown()
  }

  val isUp: Boolean
    get() {
      val b = remote ?: return false
      return runCatching { call(b, StealthProtocol.STATE) { it.readInt() == 1 } }.getOrDefault(false)
    }

  fun up(privateKeyBytes: ByteArray, params: AwgTransport.Params) {
    val b = bind()
    val err = call(b, StealthProtocol.UP, write = {
      it.writeByteArray(privateKeyBytes)
      StealthProtocol.writeParams(it, params)
    }) { it.readString() }
    if (err != null) throw VpnException(err)
    believedUp = true
  }

  fun down() {
    val b = remote ?: return
    believedUp = false
    val err = runCatching { call(b, StealthProtocol.DOWN) { it.readString() } }.getOrNull()
    release()
    if (err != null) throw VpnException(err)
  }

  fun stats(serverPublicKeyB64: String): Triple<Long, Long, Long>? {
    val b = remote ?: return null
    return runCatching {
      call(b, StealthProtocol.STATS, write = { it.writeString(serverPublicKeyB64) }) {
        if (it.readInt() == 1) Triple(it.readLong(), it.readLong(), it.readLong()) else null
      }
    }.getOrNull()
  }

  fun version(): String {
    val b = remote ?: return ""
    return runCatching { call(b, StealthProtocol.VERSION) { it.readString() ?: "" } }.getOrDefault("")
  }

  private fun bind(): IBinder {
    remote?.takeIf { it.isBinderAlive }?.let { return it }
    release()
    val latch = CountDownLatch(1)
    val conn = object : ServiceConnection {
      override fun onServiceConnected(name: ComponentName, service: IBinder) {
        remote = service
        latch.countDown()
      }

      override fun onServiceDisconnected(name: ComponentName) {
        // The stealth process died (crash or OS kill): its tunnel is gone with it.
        remote = null
        reportDown()
      }
    }
    if (!context.bindService(Intent(context, StealthService::class.java), conn, Context.BIND_AUTO_CREATE)) {
      throw VpnException(VpnErrors.TUNNEL_START_FAILED, "stealth bind")
    }
    connection = conn
    if (!latch.await(BIND_TIMEOUT_S, TimeUnit.SECONDS)) {
      release()
      throw VpnException(VpnErrors.TUNNEL_START_FAILED, "stealth bind timeout")
    }
    val b = remote ?: throw VpnException(VpnErrors.TUNNEL_START_FAILED, "stealth bind")
    call(b, StealthProtocol.REGISTER, write = { it.writeStrongBinder(events) }) { }
    return b
  }

  private fun release() {
    connection?.let { runCatching { context.unbindService(it) } }
    connection = null
    remote = null
  }

  private fun <T> call(b: IBinder, code: Int, write: (Parcel) -> Unit = {}, read: (Parcel) -> T): T {
    val data = Parcel.obtain()
    val reply = Parcel.obtain()
    try {
      data.writeInterfaceToken(StealthProtocol.DESCRIPTOR)
      write(data)
      b.transact(code, data, reply, 0)
      reply.readException()
      return read(reply)
    } finally {
      // The UP parcel carried the private key; wipe what we can before recycling.
      data.setDataPosition(0)
      data.setDataSize(0)
      data.recycle()
      reply.recycle()
    }
  }

  companion object {
    private const val BIND_TIMEOUT_S = 10L
  }
}
