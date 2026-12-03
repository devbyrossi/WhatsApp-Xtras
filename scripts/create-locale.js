'use strict';

const fs = require('fs');
const path = require('path');
const { LOCALES_DIR, getFallbackLocale } = require('../src/shared/i18n');

const requested = String(process.argv[2] || '').trim().replace(/_/g, '-');
let locale = '';
try { locale = Intl.getCanonicalLocales(requested)[0] || ''; } catch (_) {}
if (!locale) {
  console.error('Usage: npm run i18n:new -- <BCP-47 locale>  (example: es or fr-CA)');
  process.exit(1);
}

const destination = path.join(LOCALES_DIR, `${locale}.json`);
if (fs.existsSync(destination)) {
  console.error(`Catalog already exists: ${destination}`);
  process.exit(1);
}

const catalog = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${getFallbackLocale()}.json`), 'utf8'));
catalog.$meta = { name: locale, direction: 'ltr', whatsappLocale: locale.replace(/-/g, '_') };
fs.writeFileSync(destination, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
console.log(`Created ${destination}`);
console.log('Translate string values, preserve placeholders, then run: npm run i18n:check');
