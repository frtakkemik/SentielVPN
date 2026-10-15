package com.sentinelvpn.vpn

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import java.util.Base64

/** Mirrors app/__tests__/provisioning.test.ts so the Kotlin and TS validators stay aligned. */
class ProvisioningTest {
  private val serverKey = Base64.getEncoder().encodeToString(ByteArray(32) { 7 })
  private val clientKey = Base64.getEncoder().encodeToString(ByteArray(32) { 9 })

  private fun doc(patch: (JSONObject) -> Unit = {}): String = JSONObject().apply {
    put("v", 1)
    put("endpoint", "vpn.example.net:51820")
    put("serverPublicKey", serverKey)
    put("clientPublicKey", clientKey)
    put("addresses", JSONArray(listOf("10.66.66.2/32", "fd66:66:66::2/128")))
    put("dns", JSONArray(listOf("10.66.66.1")))
    put("mtu", 1280)
    put("persistentKeepalive", 25)
    put("probe", "10.66.66.1:8787")
    patch(this)
  }.toString()

  private fun issueOf(text: String): String = try {
    Provisioning.parse(text, clientKey)
    fail("expected rejection")
    ""
  } catch (e: Provisioning.InvalidProvisioning) {
    e.issue
  }

  @Test fun acceptsValidDocument() {
    val d = Provisioning.parse(doc(), clientKey)
    assertEquals("vpn.example.net:51820", d.endpoint.toEndpointString())
    assertFalse(d.ipv6Egress)
    assertEquals("10.66.66.2", d.ipv4Address)
    assertEquals("10.66.66.1", d.probe?.host)
  }

  @Test fun appliesDefaults() {
    val d = Provisioning.parse(doc { it.remove("mtu"); it.remove("persistentKeepalive"); it.remove("probe") }, clientKey)
    assertEquals(1280, d.mtu)
    assertEquals(25, d.persistentKeepalive)
    assertNull(d.probe)
  }

  @Test fun rejectsBadDocuments() {
    assertEquals("NOT_JSON", issueOf("nope"))
    assertEquals("UNSUPPORTED_VERSION", issueOf(doc { it.put("v", 2) }))
    assertEquals("BAD_ENDPOINT", issueOf(doc { it.put("endpoint", "bad host:1") }))
    assertEquals("BAD_ENDPOINT", issueOf(doc { it.put("endpoint", "1.2.3.4:0") }))
    assertEquals("BAD_SERVER_KEY", issueOf(doc { it.put("serverPublicKey", "abc") }))
    assertEquals("CLIENT_KEY_MISMATCH", issueOf(doc { it.put("clientPublicKey", serverKey) }))
    assertEquals("BAD_ADDRESSES", issueOf(doc { it.put("addresses", JSONArray(listOf("10.66.66.0/24"))) }))
    assertEquals("BAD_ADDRESSES", issueOf(doc { it.put("addresses", JSONArray(listOf("fd66::2/128"))) }))
    assertEquals("BAD_ADDRESSES", issueOf(doc { it.put("addresses", JSONArray(listOf("10.66.66.2/32"))) }))
    assertEquals("BAD_ADDRESSES", issueOf(doc { it.put("ipv6Egress", "yes") }))
    assertEquals("BAD_DNS", issueOf(doc { it.put("dns", JSONArray(listOf("dns.google"))) }))
    assertEquals("BAD_MTU", issueOf(doc { it.put("mtu", 9000) }))
    assertEquals("BAD_KEEPALIVE", issueOf(doc { it.put("persistentKeepalive", -1) }))
    assertEquals("BAD_PROBE", issueOf(doc { it.put("probe", "8.8.8.8:80") }))
    assertEquals("BAD_ALT_PORTS", issueOf(doc { it.put("altPorts", JSONArray(listOf(443, 443))) }))
    assertEquals("BAD_ALT_PORTS", issueOf(doc { it.put("altPorts", JSONArray(listOf(51820))) }))
    assertEquals("BAD_ALT_PORTS", issueOf(doc { it.put("altPorts", JSONArray(listOf(1, 2, 3, 4))) }))
    assertEquals("BAD_ALT_PORTS", issueOf(doc { it.put("altPorts", "443") }))
    assertEquals(listOf(443, 8443), Provisioning.parse(doc { it.put("altPorts", JSONArray(listOf(443, 8443))) }, clientKey).altPorts)
    assertEquals("TOO_LARGE", issueOf(" ".repeat(5000)))
  }

  /** Same vectors as the "cross-platform agreement" block in provisioning.test.ts. */
  @Test fun agreesWithTypeScriptOnEdgeCases() {
    // Whole-number floats are the same JSON number as integers.
    assertEquals(1280, Provisioning.parse(doc { it.put("mtu", 1280.0); it.put("v", 1.0) }, clientKey).mtu)
    assertEquals("BAD_MTU", issueOf(doc { it.put("mtu", 1280.5) }))
    // Trailing input after the object is rejected.
    assertEquals("NOT_JSON", issueOf(doc() + " garbage"))
    assertEquals("NOT_JSON", issueOf(doc() + "}"))
    // Anchored matching: a trailing newline is not a valid endpoint/probe.
    assertEquals("BAD_ENDPOINT", issueOf(doc { it.put("endpoint", "vpn.example.net:51820\n") }))
    assertEquals("BAD_PROBE", issueOf(doc { it.put("probe", "10.66.66.1:8787\n") }))
    // Fullwidth digits are not hex digits.
    assertEquals("BAD_ADDRESSES", issueOf(doc { it.put("addresses", JSONArray(listOf("10.66.66.2/32", "ｆd66::2/128"))) }))
    // Trailing whitespace is fine.
    assertEquals(1280, Provisioning.parse(doc() + "\n  ", clientKey).mtu)
  }

  private fun awgBlock(patch: (JSONObject) -> Unit = {}) = JSONObject().apply {
    put("port", 51821)
    put("addresses", JSONArray(listOf("10.66.67.2/32", "fd66:66:67::2/128")))
    put("dns", JSONArray(listOf("10.66.67.1")))
    put("probe", "10.66.67.1:8787")
    put("jc", 5); put("jmin", 40); put("jmax", 70)
    put("s1", 30); put("s2", 100); put("s3", 20); put("s4", 10)
    put("h1", "100000000-199999999"); put("h2", "200000000-299999999")
    put("h3", "300000000-399999999"); put("h4", "400000000-499999999")
    patch(this)
  }

  /** Same vectors as the AmneziaWG block in provisioning.test.ts. */
  @Test fun amneziaWgParameters() {
    assertEquals(51821, Provisioning.parse(doc { it.put("awg", awgBlock()) }, clientKey).awg?.port)
    assertNull(Provisioning.parse(doc(), clientKey).awg)
    val bad = listOf<(JSONObject) -> Unit>(
      { it.put("port", 51820) },
      { it.put("addresses", JSONArray(listOf("10.66.67.2/32"))) },
      { it.put("probe", "8.8.8.8:80") },
      { it.put("jc", 17) },
      { it.put("jmin", 80); it.put("jmax", 70) },
      { it.put("jmax", 2000) },
      { it.put("s1", 44); it.put("s2", 100) },
      { it.put("h1", "1-10") },
      { it.put("h2", "299999999-200000000") },
      { it.put("h2", "150000000-250000000") },
      { it.put("h3", 300000000) },
    )
    bad.forEachIndexed { i, patch ->
      assertEquals("case ${i}", "BAD_AWG", issueOf(doc { it.put("awg", awgBlock(patch)) }))
    }
  }

  @Test fun primitiveValidators() {
    assertTrue(Provisioning.isIpv6("fd66:66:66::2"))
    assertFalse(Provisioning.isIpv6("1::2::3"))
    assertFalse(Provisioning.isIpv4("256.1.1.1"))
    assertEquals(Provisioning.HostPort.Kind.IPV6, Provisioning.parseHostPort("[2001:db8::1]:51820")?.kind)
    assertEquals("[2001:db8::1]:51820", Provisioning.parseHostPort("[2001:db8::1]:51820")?.toEndpointString())
    assertTrue(Provisioning.isPrivateIpv4("172.16.0.1"))
    assertFalse(Provisioning.isPrivateIpv4("172.32.0.1"))
  }
}
