package com.sentinelvpn.vpn

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/** Same vectors as app/__tests__/invite.test.ts. */
class InviteTest {
  private val server = "qX+gx4Iqh/F/DdfGbQdxuzs+oebBNiX3ipUksUNHA2s="
  private val client = "nB0/FogHW8iG2neVKbfmbCf8V5ATynwXaOKgvWGWzgE="
  private val token = "n2Zk3QeJ5x0b9WcY4lH7tP1sR8uV6aD2fG0hJ3kL5mN"

  private fun inv(patch: Map<String, Any?> = emptyMap()): String {
    val o = JSONObject()
      .put("v", 1).put("type", "invite").put("name", "phone-1").put("enroll", "192.168.1.22:443")
      .put("pin", "sha256/DTKKCSl1jdI6+guMPD/qmHp1antE0XGm0WxscvPORJs=")
      .put("serverPublicKey", server).put("token", token)
    patch.forEach { (k, v) -> o.put(k, v) }
    return o.toString()
  }

  @Test fun acceptsValidInvites() {
    val p = Invite.parse(inv())
    assertEquals("phone-1", p.name)
    assertEquals("192.168.1.22", p.enroll.host)
    assertEquals(443, p.enroll.port)
    assertEquals(32, p.pinSha256.size)
    Invite.parse(inv(mapOf("enroll" to "vpn.example.net:8443")))
    Invite.parse(inv(mapOf("enroll" to "[2001:db8::1]:443")))
    Invite.parse(inv() + "\n") // qrencode < file keeps the trailing newline (found on device)
  }

  @Test fun rejectsBadInvites() {
    listOf(
      mapOf("type" to "doc"),
      mapOf("v" to 2),
      mapOf("name" to "My Phone"),
      mapOf("enroll" to "192.168.1.22"),
      mapOf("pin" to "DTKKCSl1jdI6+guMPD/qmHp1antE0XGm0WxscvPORJs="),
      mapOf("pin" to "md5/abc"),
      mapOf("token" to "abc"),
      mapOf("token" to token.take(42) + "="),
      mapOf("serverPublicKey" to "not-a-key"),
    ).forEach { patch ->
      assertThrows(patch.toString(), Invite.InvalidInvite::class.java) { Invite.parse(inv(patch)) }
    }
    assertThrows(Invite.InvalidInvite::class.java) { Invite.parse(inv() + " ".repeat(1100)) }
    assertThrows(Invite.InvalidInvite::class.java) { Invite.parse(inv() + "{}") }
    assertThrows(Invite.InvalidInvite::class.java) { Invite.parse("nope") }
  }

  @Test fun tellsInvitesFromDocuments() {
    assertTrue(Invite.looksLikeInvite(inv()))
    assertFalse(Invite.looksLikeInvite("""{"v":1,"endpoint":"x:1"}"""))
    assertFalse(Invite.looksLikeInvite("garbage"))
  }

  @Test fun acceptsOnlyTheInvitedServersDocument() {
    val invite = Invite.parse(inv())
    fun doc(serverKey: String, endpoint: String) = Provisioning.parse(
      """{"v":1,"endpoint":"$endpoint","serverPublicKey":"$serverKey","clientPublicKey":"$client",
         "addresses":["10.66.66.5/32","fd66:66:66::5/128"],"dns":["10.66.66.1"]}""",
      client,
    )
    assertTrue(Invite.docMatches(doc(server, "192.168.1.22:51820"), invite))
    assertFalse(Invite.docMatches(doc(client, "192.168.1.22:51820"), invite))
    assertFalse(Invite.docMatches(doc(server, "203.0.113.9:51820"), invite))
  }
}
