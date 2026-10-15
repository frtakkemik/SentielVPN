/**
 * Values that depend on the publishing company and its website (docs/RELEASE_PLAN.md U1, U5).
 * They are null until those exist; the UI hides what is missing, and
 * __tests__/releaseConfig.test.ts fails when RELEASE=1 while anything is still null.
 */
export const releaseConfig: {
  /** Legal publisher name shown in the privacy policy. */
  publisherName: string | null;
  /** Contact address for privacy questions (must be monitored). */
  contactEmail: string | null;
  /** Public web page with the privacy policy (store listings link here too). */
  privacyPolicyUrl: string | null;
  /**
   * Base URL where the server bundle (sentinel-server-<version>.tar.gz + SHA256SUMS,
   * built by scripts/package-server.sh) is published.
   */
  serverBundleBaseUrl: string | null;
} = {
  publisherName: null,
  contactEmail: null,
  privacyPolicyUrl: null,
  serverBundleBaseUrl: null,
};

/** Version of the server bundle the guide points to; matches server/VERSION. */
export const SERVER_BUNDLE_VERSION = '1.0.0';
