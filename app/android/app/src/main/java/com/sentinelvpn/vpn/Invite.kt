package com.sentinelvpn.vpn

import org.json.JSONObject
import org.json.JSONTokener

/**
 * One-time invite from `sentinel-peer invite` (mirrors src/vpn/invite.ts and
 * ios/Shared/Invite.swift; shared test vectors in InviteTest / invite.test.ts).
 */
object Invite {
  const val MAX_BYTES = 1024

  data class Parsed(
    val name: String,
    val enroll: Provisioning.HostPort,
    /** Raw 32-byte SHA-256 of the enrollment certificate's SubjectPublicKeyInfo. */
    val pinSha256: ByteArray,
    val serverPublicKey: String,
    val token: String,
  ) {
    override fun toString() = "Invite($name, ${enroll.toEndpointString()})" // never the token
  }

  class InvalidInvite : Exception("INVITE_INVALID")

  private val NAME = Regex("^[a-z0-9-]{1,24}$")
  private val PIN = Regex("^sha256/([A-Za-z0-9+/]{43}=)$")
  private val TOKEN = Regex("^[A-Za-z0-9_-]{43}$")

  fun looksLikeInvite(text: String): Boolean =
    runCatching { (JSONTokener(text).nextValue() as? JSONObject)?.optString("type") == "invite" }.getOrDefault(false)

  fun parse(text: String): Parsed {
    if (text.length > MAX_BYTES) throw InvalidInvite()
    val o = try {
      val t = JSONTokener(text)
      val v = t.nextValue() as? JSONObject ?: throw InvalidInvite()
      // Trailing whitespace (a QR made from a file ends with a newline) is fine; anything else is not.
      if (t.nextClean() != 0.toChar()) throw InvalidInvite()
      v
    } catch (e: org.json.JSONException) {
      throw InvalidInvite()
    }
    if (o.opt("v") != 1 || o.opt("type") != "invite") throw InvalidInvite()
    val name = o.opt("name") as? String ?: throw InvalidInvite()
    val enroll = (o.opt("enroll") as? String)?.let { Provisioning.parseHostPort(it) } ?: throw InvalidInvite()
    val pin = (o.opt("pin") as? String)?.let { PIN.matchEntire(it) }?.groupValues?.get(1) ?: throw InvalidInvite()
    val server = o.opt("serverPublicKey") as? String ?: throw InvalidInvite()
    val token = o.opt("token") as? String ?: throw InvalidInvite()
    if (!NAME.matches(name) || !Provisioning.isWireGuardKey(server) || !TOKEN.matches(token)) throw InvalidInvite()
    val pinBytes = java.util.Base64.getDecoder().decode(pin)
    if (pinBytes.size != 32) throw InvalidInvite()
    return Parsed(name, enroll, pinBytes, server, token)
  }

  /** The enrolled document must be for the invited server: same key, same host. */
  fun docMatches(doc: Provisioning.Doc, invite: Parsed): Boolean =
    doc.serverPublicKey == invite.serverPublicKey &&
      doc.endpoint.host.equals(invite.enroll.host, ignoreCase = true)
}
