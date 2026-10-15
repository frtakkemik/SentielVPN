import { en } from './en';
import { tr, type Strings } from './tr';

export type Locale = 'tr' | 'en';

/** Device language via Hermes Intl; Turkish devices get Turkish, everything else English. */
function detectLocale(): Locale {
  try {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return tag.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  } catch {
    return 'en';
  }
}

export const locale: Locale = detectLocale();
export const strings: Strings = locale === 'tr' ? tr : en;
