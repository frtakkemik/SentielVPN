package com.sentinelvpn.vpn

import java.io.IOException
import java.net.URL
import java.security.MessageDigest
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLHandshakeException
import javax.net.ssl.X509TrustManager
import org.json.JSONObject

/**
 * Sends this device's PUBLIC key to the server's enrollment service with a one-time
 * invite and returns the provisioning document (server/sentinel-enroll.py).
 *
 * Trust: the server certificate is self-signed; the only anchor is the SHA-256 of its
 * SubjectPublicKeyInfo carried in the invite QR. The platform's standard hostname check
 * stays on (the server puts its address in the certificate SAN). TLS 1.3 only.
 */
object Enroller {
  private const val CONNECT_TIMEOUT_MS = 10_000
  private const val READ_TIMEOUT_MS = 30_000 // the server runs `sentinel-peer add`
  private const val MAX_RESPONSE = 8 * 1024

  /** Accepts exactly one leaf key; never falls back to the system CA store. */
  private class PinningTrustManager(private val pin: ByteArray) : X509TrustManager {
    override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {
      val leaf = chain?.firstOrNull() ?: throw CertificateException("no certificate")
      leaf.checkValidity()
      val spki = MessageDigest.getInstance("SHA-256").digest(leaf.publicKey.encoded)
      if (!MessageDigest.isEqual(spki, pin)) throw CertificateException("pin mismatch")
    }

    override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) =
      throw CertificateException("client certificates are not used")

    override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
  }

  /** Returns the raw provisioning JSON; throws [VpnException] with an ENROLL_* code. */
  fun enroll(invite: Invite.Parsed, clientPublicKey: String): String {
    val ctx = SSLContext.getInstance("TLSv1.3")
    ctx.init(null, arrayOf(PinningTrustManager(invite.pinSha256)), null)
    val conn = URL("https://${invite.enroll.toEndpointString()}/v1/enroll").openConnection() as HttpsURLConnection
    try {
      conn.sslSocketFactory = ctx.socketFactory
      conn.connectTimeout = CONNECT_TIMEOUT_MS
      conn.readTimeout = READ_TIMEOUT_MS
      conn.requestMethod = "POST"
      conn.doOutput = true
      conn.useCaches = false
      conn.instanceFollowRedirects = false
      conn.setRequestProperty("Content-Type", "application/json")
      val body = JSONObject().put("v", 1).put("token", invite.token).put("clientPublicKey", clientPublicKey)
        .toString().toByteArray(Charsets.UTF_8)
      conn.setFixedLengthStreamingMode(body.size)
      conn.outputStream.use { it.write(body) }
      val code = conn.responseCode
      if (code == 403) throw VpnException(VpnErrors.ENROLL_REJECTED)
      if (code != 200) throw VpnException(VpnErrors.ENROLL_UNREACHABLE, "http $code")
      val bytes = conn.inputStream.use { input ->
        val buf = input.readNBytesCompat(MAX_RESPONSE + 1)
        if (buf.size > MAX_RESPONSE) throw VpnException(VpnErrors.INVALID_CONFIG, "response too large")
        buf
      }
      return String(bytes, Charsets.UTF_8)
    } catch (e: SSLHandshakeException) {
      // A pin mismatch means "this is not the server from the invite" (or a MITM).
      val pinFailure = generateSequence<Throwable>(e) { it.cause }.any { it is CertificateException }
      throw VpnException(if (pinFailure) VpnErrors.ENROLL_PIN_MISMATCH else VpnErrors.ENROLL_UNREACHABLE)
    } catch (e: IOException) {
      throw VpnException(VpnErrors.ENROLL_UNREACHABLE, e.javaClass.simpleName)
    } finally {
      conn.disconnect()
    }
  }

  private fun java.io.InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buf = ByteArray(2048)
    while (out.size() < limit) {
      val n = read(buf, 0, minOf(buf.size, limit - out.size()))
      if (n < 0) break
      out.write(buf, 0, n)
    }
    return out.toByteArray()
  }
}
