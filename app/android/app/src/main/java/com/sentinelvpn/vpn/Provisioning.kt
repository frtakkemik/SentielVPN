package com.sentinelvpn.vpn

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import org.json.JSONTokener

/**
 * Authoritative validator for the server provisioning document (format v1).
 * Mirrors `src/vpn/provisioning.ts`; keep both in sync (each has unit tests).
 *
 * The document contains only public data. AllowedIPs are intentionally NOT
 * accepted: the client always routes 0.0.0.0/0 and ::/0 so a hostile document
 * cannot quietly create a leaking split tunnel.
 *
 * Validation never performs DNS lookups (InetAddress.getByName would resolve
 * hostnames on the calling thread and leak the lookup outside the tunnel).
 */
object Provisioning {
  const val MAX_BYTES = 4096
  const val MTU_MIN = 1280
  const val MTU_MAX = 1420
  const val MTU_DEFAULT = 1280
  const val KEEPALIVE_DEFAULT = 25

  data class HostPort(val host: String, val port: Int, val kind: Kind) {
    enum class Kind { IPV4, IPV6, HOSTNAME }

    /** Endpoint string as WireGuard's InetEndpoint.parse expects it. */
    fun toEndpointString(): String = if (kind == Kind.IPV6) "[$host]:$port" else "$host:$port"
  }

  data class Doc(
    val endpoint: HostPort,
    val serverPublicKey: String,
    val clientPublicKey: String,
    val addresses: List<String>,
    /** Whether the server forwards IPv6 to the internet (otherwise IPv6 is captured and dropped). */
    val ipv6Egress: Boolean,
    val dns: List<String>,
    val mtu: Int,
    val persistentKeepalive: Int,
    val probe: HostPort?,
    /** Extra UDP ports on the same host that the server redirects to WireGuard. */
    val altPorts: List<Int> = emptyList(),
    /** AmneziaWG transport (ADR 0004); null when the server offers none. */
    val awg: Awg? = null,
  ) {
    val ipv4Address: String get() = addresses.first { isIpv4(it.substringBefore('/')) }.substringBefore('/')
  }

  /**
   * AmneziaWG obfuscation parameters: packet-shaping values, not keys. Mirrors AwgParams
   * in provisioning.ts; bounds keep hostile documents from producing fragmented packets.
   */
  data class Awg(
    val port: Int,
    val addresses: List<String>,
    val dns: List<String>,
    val probe: HostPort?,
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
    val ipv4Address: String get() = addresses.first { isIpv4(it.substringBefore('/')) }.substringBefore('/')
  }

  private const val HEADER_MIN = 5L
  private const val HEADER_MAX = 4_294_967_295L
  private val HEADER_RANGE = Regex("^(\\d{1,10})(?:-(\\d{1,10}))?$")

  fun parseHeaderRange(raw: Any?): LongRange? {
    val m = (raw as? String)?.let { HEADER_RANGE.matchEntire(it) } ?: return null
    val lo = m.groupValues[1].toLong()
    val hi = m.groupValues[2].ifEmpty { m.groupValues[1] }.toLong()
    return if (lo >= HEADER_MIN && hi <= HEADER_MAX && lo <= hi) lo..hi else null
  }

  private fun validAddressPair(a: List<String>?): Boolean =
    a != null && a.size == 2 && a.all(::isHostCidr) && a.count { isIpv4(it.substringBefore('/')) } == 1

  private fun validDns(d: List<String>?): Boolean =
    d != null && d.size in 1..4 && d.all { isIpv4(it) || isIpv6(it) }

  private fun parseAwg(raw: Any?, usedPorts: List<Int>): Awg? {
    if (raw == null || raw == JSONObject.NULL) return null
    val o = raw as? JSONObject ?: throw InvalidProvisioning("BAD_AWG")
    fun bad(): Nothing = throw InvalidProvisioning("BAD_AWG")
    fun int(key: String, min: Int, max: Int): Int =
      integral(o.opt(key))?.takeIf { it in min..max } ?: bad()
    val port = int("port", 1, 65535).also { if (it in usedPorts) bad() }
    val addresses = stringList(o.opt("addresses")).takeIf(::validAddressPair) ?: bad()
    val dns = stringList(o.opt("dns")).takeIf(::validDns) ?: bad()
    val probe = when (val p = o.opt("probe")) {
      null, JSONObject.NULL -> null
      is String -> parseHostPort(p)?.takeIf { it.kind == HostPort.Kind.IPV4 && isPrivateIpv4(it.host) } ?: bad()
      else -> bad()
    }
    val jc = int("jc", 0, 16)
    val jmin = int("jmin", 0, 1280)
    val jmax = int("jmax", jmin, 1280)
    val s1 = int("s1", 0, 512)
    val s2 = int("s2", 0, 512)
    val s3 = int("s3", 0, 512)
    val s4 = int("s4", 0, 64)
    if (s1 + 56 == s2) bad() // init and response packets would have the same size
    val hs = listOf("h1", "h2", "h3", "h4").map { o.opt(it) }
    val ranges = hs.map { parseHeaderRange(it) ?: bad() }.sortedBy { it.first }
    for (i in 1 until ranges.size) if (ranges[i].first <= ranges[i - 1].last) bad()
    return Awg(port, addresses, dns, probe, jc, jmin, jmax, s1, s2, s3, s4,
      hs[0] as String, hs[1] as String, hs[2] as String, hs[3] as String)
  }

  /** Thrown with a ProvisioningIssue-style reason; mapped to INVALID_CONFIG for JS. */
  class InvalidProvisioning(val issue: String) : Exception(issue)

  fun parse(text: String, expectedClientPublicKey: String): Doc {
    if (text.length > MAX_BYTES) throw InvalidProvisioning("TOO_LARGE")
    val o = try {
      // Reject anything after the object (org.json would otherwise ignore trailing input).
      val tokener = JSONTokener(text)
      val value = tokener.nextValue()
      if (value !is JSONObject || tokener.nextClean() != 0.toChar()) throw InvalidProvisioning("NOT_JSON")
      value
    } catch (e: JSONException) {
      throw InvalidProvisioning("NOT_JSON")
    }
    if (integral(o.opt("v")) != 1) throw InvalidProvisioning("UNSUPPORTED_VERSION")

    val endpoint = (o.opt("endpoint") as? String)?.let(::parseHostPort)
      ?: throw InvalidProvisioning("BAD_ENDPOINT")

    val serverKey = o.opt("serverPublicKey") as? String
    if (serverKey == null || !isWireGuardKey(serverKey)) throw InvalidProvisioning("BAD_SERVER_KEY")
    val clientKey = o.opt("clientPublicKey") as? String
    if (clientKey == null || !isWireGuardKey(clientKey)) throw InvalidProvisioning("BAD_CLIENT_KEY")
    if (clientKey != expectedClientPublicKey) throw InvalidProvisioning("CLIENT_KEY_MISMATCH")

    val addresses = stringList(o.opt("addresses")) ?: throw InvalidProvisioning("BAD_ADDRESSES")
    // Exactly one IPv4 and one IPv6 host address. The IPv6 address is required even without
    // IPv6 egress so both OSes route ::/0 into the tunnel (server drops it) instead of bypassing it.
    if (addresses.size != 2 ||
      !addresses.all(::isHostCidr) ||
      addresses.count { isIpv4(it.substringBefore('/')) } != 1
    ) throw InvalidProvisioning("BAD_ADDRESSES")

    val ipv6Egress = when (val raw = o.opt("ipv6Egress")) {
      null -> false
      is Boolean -> raw
      else -> throw InvalidProvisioning("BAD_ADDRESSES")
    }

    val dns = stringList(o.opt("dns")) ?: throw InvalidProvisioning("BAD_DNS")
    if (dns.size !in 1..4 || !dns.all { isIpv4(it) || isIpv6(it) }) throw InvalidProvisioning("BAD_DNS")

    val mtu = intOrDefault(o, "mtu", MTU_DEFAULT) ?: throw InvalidProvisioning("BAD_MTU")
    if (mtu !in MTU_MIN..MTU_MAX) throw InvalidProvisioning("BAD_MTU")

    val keepalive = intOrDefault(o, "persistentKeepalive", KEEPALIVE_DEFAULT)
      ?: throw InvalidProvisioning("BAD_KEEPALIVE")
    if (keepalive !in 0..120) throw InvalidProvisioning("BAD_KEEPALIVE")

    val probe = when (val raw = o.opt("probe")) {
      null, JSONObject.NULL -> null
      is String -> parseHostPort(raw)?.takeIf { it.kind == HostPort.Kind.IPV4 && isPrivateIpv4(it.host) }
        ?: throw InvalidProvisioning("BAD_PROBE")
      else -> throw InvalidProvisioning("BAD_PROBE")
    }

    val altPorts = when (val raw = o.opt("altPorts")) {
      null -> emptyList()
      is JSONArray -> {
        val ports = (0 until raw.length()).map { integral(raw.get(it)) ?: throw InvalidProvisioning("BAD_ALT_PORTS") }
        if (ports.size > 3 || ports.any { it !in 1..65535 || it == endpoint.port } || ports.toSet().size != ports.size) {
          throw InvalidProvisioning("BAD_ALT_PORTS")
        }
        ports
      }
      else -> throw InvalidProvisioning("BAD_ALT_PORTS")
    }

    val awg = parseAwg(o.opt("awg"), listOf(endpoint.port) + altPorts)

    return Doc(endpoint, serverKey, clientKey, addresses, ipv6Egress, dns, mtu, keepalive, probe, altPorts, awg)
  }

  private fun stringList(raw: Any?): List<String>? {
    if (raw !is JSONArray) return null
    return (0 until raw.length()).map { raw.get(it) as? String ?: return null }
  }

  /** Returns the default when absent, null when present but not an integer. */
  private fun intOrDefault(o: JSONObject, key: String, default: Int): Int? {
    if (!o.has(key)) return default
    return integral(o.get(key))
  }

  /**
   * JSON has one number type: 1280 and 1280.0 are the same value (TS and Swift agree).
   * org.json may return Int, Long or Double; accept any whole number in Int range.
   */
  private fun integral(raw: Any?): Int? {
    if (raw !is Number || raw is Float) return null
    val d = raw.toDouble()
    if (d.isNaN() || d != Math.floor(d) || d < Int.MIN_VALUE || d > Int.MAX_VALUE) return null
    return d.toInt()
  }

  // ---------- primitive validators ----------

  private val IPV4_PART = Regex("^(0|[1-9]\\d{0,2})$")
  private val IPV6_CHARS = Regex("^[0-9a-fA-F:]+$")
  private val IPV6_GROUP = Regex("^[0-9a-fA-F]{1,4}$")
  private val HOST_LABEL = Regex("^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$")
  private val WG_KEY = Regex("^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$")
  private val BRACKETED = Regex("^\\[([^\\]]+)]:(\\d{1,5})$")
  private val PLAIN = Regex("^([^:\\[\\]]+):(\\d{1,5})$")

  fun isIpv4(s: String): Boolean {
    val parts = s.split('.')
    return parts.size == 4 && parts.all { IPV4_PART.matches(it) && it.toInt() <= 255 }
  }

  fun isIpv6(s: String): Boolean {
    if (s.length !in 2..39 || !IPV6_CHARS.matches(s)) return false
    val halves = s.split("::")
    if (halves.size > 2) return false
    fun groups(part: String) = if (part.isEmpty()) emptyList() else part.split(':')
    val all = groups(halves[0]) + (if (halves.size == 2) groups(halves[1]) else emptyList())
    if (!all.all { IPV6_GROUP.matches(it) }) return false
    return if (halves.size == 2) all.size < 8 else all.size == 8
  }

  fun isHostname(s: String): Boolean =
    s.length in 1..253 && s.split('.').all { HOST_LABEL.matches(it) }

  fun isWireGuardKey(s: String): Boolean = WG_KEY.matches(s)

  fun parseHostPort(s: String): HostPort? {
    val (host, portStr) = BRACKETED.matchEntire(s)?.destructured?.let { (h, p) ->
      if (!isIpv6(h)) return null
      h to p
    } ?: PLAIN.matchEntire(s)?.destructured?.let { (h, p) -> h to p } ?: return null
    val port = portStr.toIntOrNull() ?: return null
    if (port !in 1..65535) return null
    return when {
      isIpv6(host) -> HostPort(host, port, HostPort.Kind.IPV6)
      isIpv4(host) -> HostPort(host, port, HostPort.Kind.IPV4)
      isHostname(host) -> HostPort(host, port, HostPort.Kind.HOSTNAME)
      else -> null
    }
  }

  fun isHostCidr(s: String): Boolean {
    val parts = s.split('/')
    if (parts.size != 2) return false
    val (ip, prefix) = parts
    return (isIpv4(ip) && prefix == "32") || (isIpv6(ip) && prefix == "128")
  }

  fun isPrivateIpv4(s: String): Boolean {
    if (!isIpv4(s)) return false
    val (a, b) = s.split('.').map { it.toInt() }
    return a == 10 || (a == 172 && b in 16..31) || (a == 192 && b == 168)
  }
}
