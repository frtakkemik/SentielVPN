/**
 * One-time invite (produced by `sentinel-peer invite`). Lets the phone register its own
 * public key with the server's enrollment service instead of the operator running
 * `sentinel-peer add` over SSH. Native code re-validates it authoritatively
 * (Invite.kt / Invite.swift); keep the three in sync with their tests.
 *
 * The invite carries a secret (the one-time token) but no key material:
 *  - enroll: where the enrollment service listens (TLS)
 *  - pin:    SHA-256 of that service's certificate public key (SPKI); the only trust anchor
 *  - serverPublicKey: the WireGuard key the returned document must carry
 */
import { isWireGuardKey, parseHostPort, type ProvisioningDoc } from './provisioning';

export const INVITE_MAX_BYTES = 1024;

export interface Invite {
  v: 1;
  name: string;
  enroll: { host: string; port: number };
  /** base64 SHA-256 of the enrollment certificate's SubjectPublicKeyInfo. */
  pinSha256: string;
  serverPublicKey: string;
  token: string;
}

export type InviteResult = { ok: true; invite: Invite } | { ok: false };

const NAME_RE = /^[a-z0-9-]{1,24}$/;
const PIN_RE = /^sha256\/([A-Za-z0-9+/]{43}=)$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** True when the text is meant to be an invite (as opposed to a provisioning document). */
export function looksLikeInvite(text: string): boolean {
  try {
    const o = JSON.parse(text) as unknown;
    return typeof o === 'object' && o !== null && (o as Record<string, unknown>).type === 'invite';
  } catch {
    return false;
  }
}

export function parseInvite(text: string): InviteResult {
  if (text.length > INVITE_MAX_BYTES) {
    return { ok: false };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false };
  }
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || o.type !== 'invite') {
    return { ok: false };
  }
  const enroll = typeof o.enroll === 'string' ? parseHostPort(o.enroll) : null;
  const pin = typeof o.pin === 'string' ? PIN_RE.exec(o.pin) : null;
  if (
    typeof o.name !== 'string' ||
    !NAME_RE.test(o.name) ||
    !enroll ||
    !pin ||
    typeof o.serverPublicKey !== 'string' ||
    !isWireGuardKey(o.serverPublicKey) ||
    typeof o.token !== 'string' ||
    !TOKEN_RE.test(o.token)
  ) {
    return { ok: false };
  }
  return {
    ok: true,
    invite: {
      v: 1,
      name: o.name,
      enroll: { host: enroll.host, port: enroll.port },
      pinSha256: pin[1] ?? '',
      serverPublicKey: o.serverPublicKey,
      token: o.token,
    },
  };
}

/**
 * The document returned by enrollment must be for the server the invite named: same
 * WireGuard key and same host. Defence in depth on top of the pinned TLS channel.
 */
export function docMatchesInvite(doc: ProvisioningDoc, invite: Invite): boolean {
  return (
    doc.serverPublicKey === invite.serverPublicKey &&
    doc.endpoint.host.toLowerCase() === invite.enroll.host.toLowerCase()
  );
}
