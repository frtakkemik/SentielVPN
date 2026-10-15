#!/usr/bin/env node
/**
 * Writes the website copies of the privacy policy (docs/legal/privacy-policy.{tr,en}.md)
 * from the in-app source app/src/legal/privacyPolicy.ts, so the store-linked page and the
 * app can never disagree. Run from anywhere: node scripts/gen-legal-md.js [--check]
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app/src/legal/privacyPolicy.ts'), 'utf8');

// The source is plain data; strip the TypeScript bits and evaluate the object literal.
const date = /PRIVACY_POLICY_DATE = '([^']+)'/.exec(src)[1];
const literal = src.slice(src.indexOf('= {', src.indexOf('export const privacyPolicy')) + 2, src.lastIndexOf('};') + 1);
// eslint-disable-next-line no-new-func
const policy = Function(`"use strict"; return (${literal});`)();

const titles = { tr: 'Sentinel VPN — Gizlilik Politikası', en: 'Sentinel VPN — Privacy Policy' };
const dated = { tr: 'Yürürlük tarihi', en: 'Effective date' };
const generated = '<!-- Generated from app/src/legal/privacyPolicy.ts by scripts/gen-legal-md.js. Do not edit. -->';

let drift = false;
for (const lang of ['tr', 'en']) {
  const md = [
    generated,
    `# ${titles[lang]}`,
    '',
    `${dated[lang]}: ${date}`,
    '',
    ...policy[lang].flatMap(s => [`## ${s.title}`, '', ...s.body.flatMap(p => [p, '']) ]),
  ].join('\n');
  const out = path.join(root, 'docs', 'legal', `privacy-policy.${lang}.md`);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== md) {
      console.error(`${out} is out of date; run node scripts/gen-legal-md.js`);
      drift = true;
    }
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, md);
    console.log(`wrote ${path.relative(root, out)}`);
  }
}
process.exit(drift ? 1 : 0);
