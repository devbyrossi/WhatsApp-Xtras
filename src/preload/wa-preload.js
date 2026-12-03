/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Preload da view do WhatsApp. Faz a ponte entre o processo principal e o
 * codigo injetado no mundo principal da pagina (src/inject/*).
 * A comunicacao usa window.postMessage com um canal fixo.
 */
const { ipcRenderer, contextBridge, webFrame } = require('electron');
const fs = require('fs');
const path = require('path');

const CH = '__WXTRA__';
const ACCOUNT_ID = (process.argv.find((a) => a.startsWith('--wxtra-account=')) || '').split('=')[1] || 'default';
const NO_WAJS = (process.argv.find((a) => a.startsWith('--wxtra-no-wajs=')) || '').split('=')[1] === '1';
const ASSETS = path.join(__dirname, '..', '..', 'assets');
const APP_ICON_PATH = path.join(ASSETS, 'icon.png');
// Versao monocromatica branca: o icone da barra do WhatsApp fica sobre fundo
// escuro e precisa acompanhar os demais icones, que sao de cor unica.
const NAV_ICON_PATH = path.join(ASSETS, 'xtras-white.png');
const APP_VERSION = (() => {
  try { return require('../../package.json').version || '1.0.0'; }
  catch (_) { return '1.0.0'; }
})();
const REQUESTED_LOCALE = decodeURIComponent(
  (process.argv.find((arg) => arg.startsWith('--wxtra-locale=')) || '').slice('--wxtra-locale='.length)
);
const I18N_BUNDLE = require('../shared/i18n').getBundle(REQUESTED_LOCALE);

function pngDataUrl(file) {
  try { return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); }
  catch (_) { return ''; }
}

function appIconDataUrl() { return pngDataUrl(APP_ICON_PATH); }

// --------------------------------------------------------------------------
// main -> mundo principal
// --------------------------------------------------------------------------
function toPage(type, payload) {
  window.postMessage({ [CH]: true, dir: 'in', type, payload }, '*');
}

const FORWARD = [
  'wa:settings', 'wa:cmd', 'wa:run-job', 'wa:open-chat',
  'wa:window-focus', 'wa:bulk-control', 'wa:theme',
  'wa:accounts', 'wa:deleted-added', 'wa:quick-send', 'wa:quick-mute'
];
for (const ch of FORWARD) {
  ipcRenderer.on(ch, (_e, payload) => toPage(ch, payload));
}

// --------------------------------------------------------------------------
// mundo principal -> main
// --------------------------------------------------------------------------
const INVOKE_ALLOW = new Set([
  'app:get-state', 'app:set-settings', 'qr:list', 'qr:save', 'qr:remove',
  'labels:save', 'labels:remove', 'labels:assign', 'notes:set',
  'sched:list', 'sched:add', 'sched:remove', 'sched:update', 'sched:run-now',
  'bulk:pick-file', 'bulk:log', 'export:save', 'clipboard:read',
  'file:pick-image', 'file:pick-audio', 'shell:open-external',
  'shell:open-path', 'shell:show-item', 'win:open-settings', 'win:zoom',
  'win:action', 'accounts:list', 'accounts:add', 'accounts:switch',
  'accounts:reload', 'accounts:update', 'accounts:cancel-pending',
  'db:get', 'db:mark-deleted', 'db:list-deleted', 'db:get-media', 'db:save-media',
  'db:stats', 'db:summary', 'db:report', 'db:clear',
  'sound:list', 'sound:preview', 'sound:contacts', 'sound:set-contact', 'sound:pick',
  'link:open', 'link:chrome-available'
]);

const SEND_ALLOW = new Set([
  'wa:notification', 'wa:badge', 'wa:toast', 'wa:ready', 'wa:ui-ready', 'wa:profile',
  'clipboard:write', 'wa:job-result', 'db:put', 'db:media',
  'quick:send-result', 'quick:mute-result'
]);

window.addEventListener('message', async (ev) => {
  const d = ev.data;
  if (!d || d[CH] !== true || d.dir !== 'out') return;

  if (d.kind === 'send') {
    if (!SEND_ALLOW.has(d.channel)) return;
    const acc = getAccountId();
    if (d.channel === 'wa:badge') ipcRenderer.send(d.channel, { accountId: acc, count: d.payload });
    else if (d.channel === 'wa:ready') ipcRenderer.send(d.channel, { accountId: acc, ready: !!d.payload });
    else if (d.channel === 'wa:ui-ready') ipcRenderer.send(d.channel, { accountId: acc });
    else if (d.channel === 'wa:profile') ipcRenderer.send(d.channel, Object.assign({ accountId: acc }, d.payload));
    else if (d.channel === 'db:put' || d.channel === 'db:media') {
      ipcRenderer.send(d.channel, Object.assign({ accountId: acc }, d.payload));
    } else if (d.channel === 'wa:notification') {
      ipcRenderer.send(d.channel, Object.assign({ accountId: acc }, d.payload));
    } else ipcRenderer.send(d.channel, d.payload);
    return;
  }

  if (d.kind === 'invoke') {
    // Injeta a conta atual nos canais do banco de mensagens
    if (/^db:/.test(d.channel) && d.payload && typeof d.payload === 'object' && !d.payload.accountId) {
      d.payload.accountId = getAccountId();
    }
    if (!INVOKE_ALLOW.has(d.channel)) {
      window.postMessage({ [CH]: true, dir: 'in', type: 'reply', reqId: d.reqId, payload: { ok: false, error: 'canal bloqueado' } }, '*');
      return;
    }
    let res;
    try { res = await ipcRenderer.invoke(d.channel, d.payload); }
    catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ [CH]: true, dir: 'in', type: 'reply', reqId: d.reqId, payload: res }, '*');
  }
});

function getAccountId() {
  return ACCOUNT_ID || 'default';
}

// --------------------------------------------------------------------------
// Resultado de jobs agendados volta para o scheduler do processo principal
// --------------------------------------------------------------------------
ipcRenderer.on('wa:ping', () => ipcRenderer.send('wa:pong'));

// --------------------------------------------------------------------------
// API extra disponivel no mundo isolado (usada por devtools / debug)
// --------------------------------------------------------------------------
contextBridge.exposeInMainWorld('wxtraBridge', {
  version: process.versions.electron,
  appVersion: APP_VERSION,
  platform: process.platform,
  accountId: getAccountId(),
  logoDataUrl: appIconDataUrl(),
  navLogoDataUrl: pngDataUrl(NAV_ICON_PATH),
  locale: I18N_BUNDLE.locale,
  setZoom: (z) => webFrame.setZoomFactor(z)
});

// --------------------------------------------------------------------------
// CSS base injetado cedo (evita flash antes do bundle carregar)
// --------------------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.id = 'wxtra-base';
  style.textContent = `
    .wxtra-hidden{display:none!important}
    #wxtra-root{position:fixed;inset:0;pointer-events:none;z-index:2147483000}
    #wxtra-root *{pointer-events:auto}
  `;
  document.documentElement.appendChild(style);
});

// --------------------------------------------------------------------------
// Injecao no mundo principal.
// webFrame.executeJavaScript roda no contexto da propria pagina, entao o wa-js
// e carregado antes dos scripts do WhatsApp (o preload executa em document_start).
// --------------------------------------------------------------------------
const ROOT = path.join(__dirname, '..', '..');

function firstExisting(list) {
  for (const p of list) { try { if (p && fs.existsSync(p)) return p; } catch (_) {} }
  return null;
}

function injectWaJs() {
  if (NO_WAJS) { console.warn('[WA X] wa-js desativado por configuracao'); return; }
  const file = firstExisting([
    process.resourcesPath ? path.join(process.resourcesPath, 'wa-js', 'wppconnect-wa.js') : null,
    path.join(ROOT, 'node_modules', '@wppconnect', 'wa-js', 'dist', 'wppconnect-wa.js'),
    path.join(ROOT, 'vendor', 'wppconnect-wa.js')
  ]);
  if (!file) { console.warn('[WA X] wa-js nao encontrado; recursos avancados desativados'); return; }
  try {
    webFrame.executeJavaScript(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    console.error('[WA X] falha ao injetar wa-js:', err.message);
  }
}

function injectBundle() {
  const dir = path.join(ROOT, 'src', 'inject');
  const order = ['core.js', 'ui.js', 'wpp.js', 'nav.js', 'features.js', 'dashboard.js', 'tools.js', 'boot.js'];
  const parts = [];
  for (const f of order) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) parts.push(`/* ---- ${f} ---- */\n` + fs.readFileSync(p, 'utf8'));
  }
  // O bundle roda no mundo principal do WhatsApp, onde a API exposta via
  // contextBridge pode nao estar visivel. Entregamos os assets explicitamente
  // antes dos modulos para que o logo nunca dependa desse detalhe de contexto.
  const assets = JSON.stringify({
    appVersion: APP_VERSION,
    logoDataUrl: appIconDataUrl(),
    navLogoDataUrl: pngDataUrl(NAV_ICON_PATH),
    i18n: I18N_BUNDLE
  });
  const src = `(function(){try{\nwindow.__WXTRA_ASSETS__=${assets};\n${parts.join('\n')}\n}catch(e){console.error('[WA X] inject falhou',e);}})();`;
  webFrame.executeJavaScript(src).catch((err) => console.error('[WA X] bundle:', err));
}

injectWaJs();
window.addEventListener('DOMContentLoaded', injectBundle, { once: true });
