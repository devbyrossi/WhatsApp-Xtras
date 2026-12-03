'use strict';

const fs = require('fs');
const path = require('path');
const { LOCALES_DIR, getFallbackLocale, loadCatalogs } = require('../src/shared/i18n');

function flatten(object, prefix = '', result = {}) {
  for (const [key, value] of Object.entries(object)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, full, result);
    else result[full] = value;
  }
  return result;
}

function placeholders(value) {
  return [...String(value).matchAll(/\{([\w.-]+)\}/g)].map((match) => match[1]).sort().join(',');
}

function getByPath(object, key) {
  return String(key).split('.').reduce((value, part) => (
    value && typeof value === 'object' ? value[part] : undefined
  ), object);
}

function sourceFiles(directory, result = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) sourceFiles(full, result);
    else if (entry.isFile() && entry.name.endsWith('.js')) result.push(full);
  }
  return result;
}

let failed = false;
const catalogs = loadCatalogs({ refresh: true });
const base = flatten(catalogs[getFallbackLocale()]);

for (const [locale, catalog] of Object.entries(catalogs)) {
  const flat = flatten(catalog);
  const catalogKeys = (object) => Object.keys(object).filter((key) => !key.startsWith('$meta.') && !key.startsWith('$source.'));
  const missing = catalogKeys(base).filter((key) => !(key in flat));
  const extra = catalogKeys(flat).filter((key) => !(key in base));
  const badTypes = catalogKeys(base).filter((key) => key in flat && typeof flat[key] !== typeof base[key]);
  const badPlaceholders = catalogKeys(base).filter((key) => key in flat && placeholders(flat[key]) !== placeholders(base[key]));
  const sourceCatalog = catalog.$meta && catalog.$meta.source === true;
  const baseSource = (catalogs[getFallbackLocale()] && catalogs[getFallbackLocale()].$source) || {};
  const ownSource = catalog.$source || {};
  const missingSource = sourceCatalog ? [] : Object.keys(baseSource).filter((key) => !(key in ownSource));
  const extraSource = sourceCatalog ? [] : Object.keys(ownSource).filter((key) => !(key in baseSource));
  const badSourcePlaceholders = sourceCatalog ? [] : Object.keys(baseSource)
    .filter((key) => key in ownSource && placeholders(ownSource[key]) !== placeholders(baseSource[key]));
  const invalidNativeTerms = Object.entries(catalog.native || {})
    .filter(([, value]) => !Array.isArray(value) || !value.length
      || value.some((term) => typeof term !== 'string' || !term.trim()))
    .map(([key]) => `native.${key}`);
  const direction = catalog.$meta && catalog.$meta.direction;
  const name = catalog.$meta && catalog.$meta.name;
  const whatsappLocale = catalog.$meta && catalog.$meta.whatsappLocale;
  if (direction !== 'ltr' && direction !== 'rtl') {
    failed = true;
    console.error(`${locale}.json: $meta.direction must be \"ltr\" or \"rtl\".`);
  }
  if (typeof name !== 'string' || !name.trim()) {
    failed = true;
    console.error(`${locale}.json: $meta.name must be a non-empty string.`);
  }
  if (typeof whatsappLocale !== 'string' || !/^[A-Za-z]{2,3}(?:_[A-Za-z0-9]{2,8})*$/.test(whatsappLocale)) {
    failed = true;
    console.error(`${locale}.json: $meta.whatsappLocale must use WhatsApp's locale form, for example "pt_BR" or "en_US".`);
  }
  if (missing.length || extra.length || badTypes.length || badPlaceholders.length
      || missingSource.length || extraSource.length || badSourcePlaceholders.length || invalidNativeTerms.length) {
    failed = true;
    console.error(`\n${locale}.json`);
    if (missing.length) console.error('  Missing:', missing.join(', '));
    if (extra.length) console.error('  Unknown:', extra.join(', '));
    if (badTypes.length) console.error('  Type mismatch:', badTypes.join(', '));
    if (badPlaceholders.length) console.error('  Placeholder mismatch:', badPlaceholders.join(', '));
    if (missingSource.length) console.error('  Missing $source messages:', missingSource.join(' | '));
    if (extraSource.length) console.error('  Unknown $source messages:', extraSource.join(' | '));
    if (badSourcePlaceholders.length) console.error('  $source placeholder mismatch:', badSourcePlaceholders.join(' | '));
    if (invalidNativeTerms.length) console.error('  Native term lists must contain non-empty strings:', invalidNativeTerms.join(', '));
  }
}

// Static semantic-key audit. Source/gettext messages are intentionally not
// included here because their msgids may contain punctuation and whitespace.
const usedKeys = new Set();
const callPattern = /(?:\b(?:t|tr)\s*|\.t\s*)\(\s*(['"])([$A-Za-z][\w$.-]+)\1/g;
for (const file of sourceFiles(path.join(__dirname, '..', 'src'))) {
  const source = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = callPattern.exec(source))) usedKeys.add(match[2]);
}
const missingUsedKeys = [...usedKeys].filter((key) => getByPath(catalogs[getFallbackLocale()], key) === undefined);
if (missingUsedKeys.length) {
  failed = true;
  console.error('\nSemantic keys used by code but missing from fallback catalog:', missingUsedKeys.join(', '));
}

const names = fs.readdirSync(LOCALES_DIR).filter((name) => name.endsWith('.json'));
console.log(`Checked ${names.length} locale catalog(s), ${Object.keys(base).length} keys.`);
if (failed) process.exitCode = 1;
