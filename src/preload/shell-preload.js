/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/** Preload do shell e da janela de preferencias. */
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');
const i18n = require('../shared/i18n');

const REQUESTED_LOCALE = decodeURIComponent(
  (process.argv.find((arg) => arg.startsWith('--wxtra-locale=')) || '').slice('--wxtra-locale='.length)
);
const translator = i18n.createTranslator(REQUESTED_LOCALE);

// O logo vai como data-URL: a CSP destas janelas permite `data:` em img-src,
// e assim nao dependemos de como o file:// resolve caminhos relativos.
function logoDataUrl() {
  try {
    const p = path.join(__dirname, '..', '..', 'assets', 'icon.png');
    return 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
  } catch (_) { return ''; }
}

// `app.getVersion()` nao existe no renderer; o package.json e a mesma fonte que
// o electron-builder usa para versionar o pacote.
function appVersion() {
  try {
    return require(path.join(__dirname, '..', '..', 'package.json')).version || '';
  } catch (_) { return ''; }
}

const INVOKE_ALLOW = [
  'app:get-state', 'app:set-settings', 'app:reset-settings', 'app:export-config',
  'app:import-config', 'app:relaunch', 'app:quit',
  'accounts:list', 'accounts:add', 'accounts:remove', 'accounts:update',
  'accounts:switch', 'accounts:reload', 'accounts:logout', 'accounts:list',
  'win:action', 'win:open-settings', 'win:zoom',
  'qr:list', 'qr:save', 'qr:remove',
  'labels:save', 'labels:remove', 'labels:assign',
  'sched:list', 'sched:add', 'sched:remove', 'sched:update', 'sched:run-now',
  'export:save', 'file:pick-image', 'file:pick-audio',
  'shell:open-external', 'shell:open-path', 'clipboard:read',
  'db:list-deleted', 'db:get-media', 'db:save-media', 'db:stats', 'db:clear',
  'sound:list', 'sound:preview', 'sound:contacts', 'sound:set-contact', 'sound:pick',
  'sound:remove', 'sound:open-folder', 'sound:usage', 'sound:prune',
  'link:open', 'link:chrome-available'
];

const ON_ALLOW = [
  'wa:accounts', 'wa:account-switched', 'wa:settings', 'wa:toast',
  'wa:load-error', 'sched:changed', 'settings:goto', 'sound:play', 'badge:draw',
  'wa:deleted-added',
  'shell:add-account', 'shell:export-config', 'shell:import-config'
];

contextBridge.exposeInMainWorld('api', {
  invoke: (channel, payload) => {
    if (!INVOKE_ALLOW.includes(channel)) return Promise.resolve({ ok: false, error: translator.t('errors.blockedChannel', { channel }) });
    return ipcRenderer.invoke(channel, payload);
  },
  on: (channel, fn) => {
    if (!ON_ALLOW.includes(channel)) return () => {};
    const handler = (_e, payload) => fn(payload);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
  send: (channel, payload) => {
    if (channel === 'clipboard:write' || channel === 'badge:image') ipcRenderer.send(channel, payload);
  },
  platform: process.platform,
  version: appVersion(),
  logoDataUrl: logoDataUrl(),
  i18n: Object.freeze({
    locale: translator.locale,
    direction: translator.t('$meta.direction'),
    t: (key, variables) => translator.t(key, variables),
    source: (value, variables) => translator.source(value, variables)
  })
});
