package com.sentinelvpn.vpn

/**
 * Stable error codes shared with JS (`src/vpn/types.ts` VpnErrorCode).
 * Messages never reach the UI; JS renders localized text from the code.
 */
object VpnErrors {
  const val PERMISSION_DENIED = "PERMISSION_DENIED"
  const val NOT_AUTHORIZED = "NOT_AUTHORIZED"
  const val PROFILE_NOT_FOUND = "PROFILE_NOT_FOUND"
  const val PROFILE_INCOMPLETE = "PROFILE_INCOMPLETE"
  const val INVALID_CONFIG = "INVALID_CONFIG"
  const val KEY_STORE_ERROR = "KEY_STORE_ERROR"
  const val DNS_RESOLUTION_FAILURE = "DNS_RESOLUTION_FAILURE"
  const val TUNNEL_START_FAILED = "TUNNEL_START_FAILED"
  const val TUNNEL_STOPPED_EXTERNALLY = "TUNNEL_STOPPED_EXTERNALLY"
  const val PROBE_UNREACHABLE = "PROBE_UNREACHABLE"
  const val PROBE_MISMATCH = "PROBE_MISMATCH"
  const val PROBE_NOT_CONFIGURED = "PROBE_NOT_CONFIGURED"
  const val SCAN_CANCELLED = "SCAN_CANCELLED"
  const val CAMERA_PERMISSION_DENIED = "CAMERA_PERMISSION_DENIED"
  const val CAMERA_UNAVAILABLE = "CAMERA_UNAVAILABLE"
  const val INVITE_INVALID = "INVITE_INVALID"
  const val ENROLL_REJECTED = "ENROLL_REJECTED"
  const val ENROLL_UNREACHABLE = "ENROLL_UNREACHABLE"
  const val ENROLL_PIN_MISMATCH = "ENROLL_PIN_MISMATCH"
  const val ENROLL_MISMATCH = "ENROLL_MISMATCH"
  const val UNKNOWN = "UNKNOWN"
}

/** Exception carrying one of [VpnErrors]; its message must never contain secrets. */
class VpnException(val code: String, message: String = code, cause: Throwable? = null) :
  Exception(message, cause)
