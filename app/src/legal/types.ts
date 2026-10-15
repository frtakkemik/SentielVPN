export interface LicenseComponent {
  name: string;
  version: string;
  /** SPDX identifier. */
  license: string;
  /** Key into `texts`. */
  text: string;
  /** Shown above the licence text when the text itself carries no copyright line. */
  copyright?: string;
  url: string;
  platforms: ('android' | 'ios')[];
  use: { tr: string; en: string };
}

export interface LicenseData {
  components: LicenseComponent[];
  texts: Record<string, string>;
}
