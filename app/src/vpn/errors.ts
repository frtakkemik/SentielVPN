import type { VpnErrorCode } from './types';

const KNOWN_CODES: ReadonlySet<string> = new Set<VpnErrorCode>([
  'PERMISSION_DENIED',
  'NOT_AUTHORIZED',
  'PROFILE_NOT_FOUND',
  'PROFILE_INCOMPLETE',
  'INVALID_CONFIG',
  'KEY_STORE_ERROR',
  'DNS_RESOLUTION_FAILURE',
  'TUNNEL_START_FAILED',
  'TUNNEL_STOPPED_EXTERNALLY',
  'NETWORK_UNAVAILABLE',
  'PROBE_UNREACHABLE',
  'PROBE_MISMATCH',
  'PROBE_NOT_CONFIGURED',
  'NATIVE_UNAVAILABLE',
  'SCAN_CANCELLED',
  'CAMERA_PERMISSION_DENIED',
  'CAMERA_UNAVAILABLE',
  'INVITE_INVALID',
  'ENROLL_REJECTED',
  'ENROLL_UNREACHABLE',
  'ENROLL_PIN_MISMATCH',
  'ENROLL_MISMATCH',
  'UNKNOWN',
]);

export function isVpnErrorCode(value: unknown): value is VpnErrorCode {
  return typeof value === 'string' && KNOWN_CODES.has(value);
}

/** Maps any string coming from native into a known code; unknown codes collapse to UNKNOWN. */
export function parseErrorCode(value: unknown): VpnErrorCode | null {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  return isVpnErrorCode(value) ? value : 'UNKNOWN';
}

export class VpnError extends Error {
  readonly code: VpnErrorCode;

  constructor(code: VpnErrorCode, message?: string) {
    // Messages are developer-facing only; the UI renders localized text from the code.
    super(message ?? code);
    this.name = 'VpnError';
    this.code = code;
  }
}

/**
 * Converts anything thrown by a native promise rejection (or JS) into a VpnError.
 * Native modules reject with `code` set to one of our stable codes; the native
 * message is deliberately dropped because it is not localized and could, in a
 * buggy native path, contain sensitive detail.
 */
export function toVpnError(err: unknown): VpnError {
  if (err instanceof VpnError) {
    return err;
  }
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = parseErrorCode((err as { code: unknown }).code);
    return new VpnError(code ?? 'UNKNOWN');
  }
  return new VpnError('UNKNOWN');
}
