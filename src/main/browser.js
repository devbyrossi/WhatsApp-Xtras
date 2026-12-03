/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Abertura de links externos no navegador do sistema.
 * Preferencia: Google Chrome (se instalado e configurado) -> navegador padrao.
 */
const { shell } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { t } = require('../shared/i18n');

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
let store = null;
let chromeCache;

function init(deps) { store = deps.store; }

function findChrome() {
  if (chromeCache !== undefined) return chromeCache;
  const candidates = process.platform === 'win32'
    ? [
      path.join(process.env['PROGRAMFILES'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env['LOCALAPPDATA'] || path.join(os.homedir(), 'AppData', 'Local'), 'Google', 'Chrome', 'Application', 'chrome.exe')
    ]
    : [
      '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome',
      '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
      '/var/lib/flatpak/exports/bin/com.google.Chrome',
      path.join(os.homedir(), '.local/share/flatpak/exports/bin/com.google.Chrome')
    ];
  chromeCache = candidates.find((p) => { try { return fs.existsSync(p); } catch (_) { return false; } }) || null;
  return chromeCache;
}

function hasChrome() { return !!findChrome(); }

/**
 * @param {string} url
 * @returns {{ok:boolean, via?:string, error?:string}}
 */
function open(url) {
  let parsed;
  try { parsed = new URL(String(url)); } catch (_) { return { ok: false, error: t('errors.invalidUrl') }; }
  if (!SAFE_PROTOCOLS.has(parsed.protocol)) return { ok: false, error: t('errors.blockedProtocol', { protocol: parsed.protocol }) };

  const mode = (store && store.get('settings.externalBrowser')) || 'default';

  if (mode === 'chrome' && parsed.protocol.startsWith('http')) {
    const chrome = findChrome();
    if (chrome) {
      try {
        spawn(chrome, [parsed.href], { detached: true, stdio: 'ignore' }).unref();
        return { ok: true, via: 'chrome' };
      } catch (err) {
        console.warn('[browser] chrome falhou, usando padrao:', err.message);
      }
    }
  }

  shell.openExternal(parsed.href).catch((err) => console.warn('[browser]', err.message));
  return { ok: true, via: 'default' };
}

module.exports = { init, open, hasChrome, findChrome };
