/**
 * WhatsApp Xtra internationalization runtime.
 *
 * Catalogs are discovered from src/locales/*.json. Adding a translation must
 * never require changing this file: create a catalog whose filename is a BCP
 * 47 locale (for example es.json or fr-CA.json) and run `npm run i18n:check`.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'locales');
let fallbackLocale = '';
let activeLocale = '';
let cachedCatalogs = null;

function canonicalize(locale) {
  const raw = String(locale || '').trim().replace(/_/g, '-');
  if (!raw) return '';
  try { return Intl.getCanonicalLocales(raw)[0] || ''; }
  catch (_) { return raw; }
}

function loadCatalogs({ refresh = false } = {}) {
  if (cachedCatalogs && !refresh) return cachedCatalogs;
  const found = Object.create(null);
  for (const file of fs.readdirSync(LOCALES_DIR, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.toLowerCase().endsWith('.json')) continue;
    const locale = canonicalize(file.name.slice(0, -5));
    if (!locale) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file.name), 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('catalog must be an object');
      found[locale] = Object.freeze(parsed);
    } catch (error) {
      console.warn(`[i18n] Ignoring invalid catalog ${file.name}: ${error.message}`);
    }
  }
  const fallbacks = Object.keys(found).filter((locale) => found[locale].$meta && found[locale].$meta.fallback === true);
  if (fallbacks.length !== 1) throw new Error('Exactly one locale catalog must set $meta.fallback to true');
  fallbackLocale = fallbacks[0];
  if (!activeLocale) activeLocale = fallbackLocale;
  cachedCatalogs = Object.freeze(found);
  return cachedCatalogs;
}

function availableLocales() {
  return Object.keys(loadCatalogs());
}

function localeDescriptors(displayLocale) {
  const catalogs = loadCatalogs();
  const collator = new Intl.Collator(resolveLocale(displayLocale), { sensitivity: 'base' });
  return Object.keys(catalogs).map((locale) => {
    const meta = catalogs[locale].$meta || {};
    return {
      locale,
      name: String(meta.name || locale),
      direction: meta.direction === 'rtl' ? 'rtl' : 'ltr',
      whatsappLocale: String(meta.whatsappLocale || locale.replace(/-/g, '_'))
    };
  }).sort((a, b) => collator.compare(a.name, b.name));
}

function getFallbackLocale() {
  loadCatalogs();
  return fallbackLocale;
}

function resolveLocale(preferred) {
  const available = availableLocales();
  const exact = canonicalize(preferred);
  if (available.includes(exact)) return exact;

  const language = exact.split('-')[0].toLowerCase();
  if (language) {
    const base = available.find((item) => item.toLowerCase() === language);
    if (base) return base;
    const regional = available.find((item) => item.toLowerCase().startsWith(language + '-'));
    if (regional) return regional;
  }
  return getFallbackLocale();
}

function getByPath(object, key) {
  return String(key).split('.').reduce((value, part) => (
    value && typeof value === 'object' ? value[part] : undefined
  ), object);
}

function interpolate(value, variables) {
  if (typeof value !== 'string') return value;
  return value.replace(/\{([\w.-]+)\}/g, (match, name) => {
    const replacement = getByPath(variables || {}, name);
    return replacement === undefined || replacement === null ? match : String(replacement);
  });
}

function translate(locale, key, variables) {
  const catalogs = loadCatalogs();
  const resolved = resolveLocale(locale);
  let value = getByPath(catalogs[resolved], key);
  if (value === undefined) value = getByPath(catalogs[getFallbackLocale()], key);
  if (value === undefined) {
    console.warn(`[i18n] Missing key: ${key}`);
    return key;
  }
  return interpolate(value, variables);
}

/**
 * Compatibility bridge for UI copy that predates semantic keys. The source
 * text acts as a gettext-style msgid and translations live in `$source` in
 * each catalog. New code should use t() with semantic keys.
 */
function translateSource(locale, source, variables) {
  if (typeof source !== 'string' || !source) return source;
  const catalogs = loadCatalogs();
  const resolved = resolveLocale(locale);
  let value = catalogs[resolved].$source && catalogs[resolved].$source[source];
  if (value === undefined && catalogs[resolved].$meta && catalogs[resolved].$meta.source === true) value = source;
  const fallback = catalogs[getFallbackLocale()];
  if (value === undefined) value = fallback.$source && fallback.$source[source];
  return interpolate(value === undefined ? source : value, variables);
}

function setLocale(preferred) {
  activeLocale = resolveLocale(preferred);
  return activeLocale;
}

function getLocale() { return activeLocale; }
function getLocaleDescriptor(preferred) {
  const locale = resolveLocale(preferred || activeLocale);
  return localeDescriptors(locale).find((item) => item.locale === locale);
}
function t(key, variables) { return translate(activeLocale, key, variables); }

function createTranslator(preferred) {
  const locale = resolveLocale(preferred);
  return Object.freeze({
    locale,
    t: (key, variables) => translate(locale, key, variables),
    source: (value, variables) => translateSource(locale, value, variables)
  });
}

function getBundle(preferred) {
  const catalogs = loadCatalogs();
  const locale = resolveLocale(preferred);
  return {
    locale,
    fallbackLocale: getFallbackLocale(),
    messages: catalogs[locale],
    fallbackMessages: catalogs[getFallbackLocale()]
  };
}

module.exports = {
  LOCALES_DIR,
  getFallbackLocale,
  availableLocales,
  localeDescriptors,
  getLocaleDescriptor,
  resolveLocale,
  setLocale,
  getLocale,
  getBundle,
  createTranslator,
  translate,
  translateSource,
  t,
  loadCatalogs
};
