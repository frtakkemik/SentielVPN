/**
 * Redaction for anything that may end up in logs or a user-exported diagnostic
 * report. Defense in depth: secrets should never reach JS at all, but if a bug
 * ever routes one here, it must not be written out.
 */

// WireGuard keys are 32 bytes => 44 base64 chars ending in '='.
const WG_KEY = /\b[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=(?![A-Za-z0-9+/=])/g;
const INI_SECRET = /^\s*(PrivateKey|PresharedKey)\s*=.*$/gim;
const JSON_SECRET =
  /"(privateKey|private_key|presharedKey|preshared_key|token|accessToken|password|secret)"\s*:\s*"[^"]*"/gi;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const PRIVATE_KEY_HEX = /\bprivate_key=[0-9a-f]{64}\b/gi;

export const REDACTED = '[REDACTED]';

export function redact(input: string): string {
  return input
    .replace(INI_SECRET, (_m, name: string) => `${name} = ${REDACTED}`)
    .replace(JSON_SECRET, (_m, name: string) => `"${name}":"${REDACTED}"`)
    .replace(PRIVATE_KEY_HEX, `private_key=${REDACTED}`)
    .replace(BEARER, `Bearer ${REDACTED}`)
    .replace(WG_KEY, REDACTED);
}

/**
 * Public keys are not secret, but they are stable device identifiers; show only
 * a short fingerprint in exported reports.
 */
export function fingerprintKey(publicKey: string): string {
  return publicKey.length > 8 ? `${publicKey.slice(0, 6)}…` : REDACTED;
}

/** The only logger the app should use. Never logs in release builds. */
export function safeLog(message: string, detail?: unknown): void {
  if (!__DEV__) {
    return;
  }
  const text =
    detail === undefined
      ? message
      : `${message} ${redact(
          typeof detail === 'string' ? detail : JSON.stringify(detail),
        )}`;
  console.log(`[sentinel] ${redact(text)}`);
}
