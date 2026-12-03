/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/** Preload da janela de resposta rapida. */
const { contextBridge, ipcRenderer } = require('electron');
const i18n = require('../shared/i18n');
const requestedLocale = decodeURIComponent(
  (process.argv.find((arg) => arg.startsWith('--wxtra-locale=')) || '').slice('--wxtra-locale='.length)
);
const translator = i18n.createTranslator(requestedLocale);

contextBridge.exposeInMainWorld('quick', {
  // O main manda a pilha inteira; o renderer so desenha.
  onRender: (fn) => ipcRenderer.on('quick:render', (_e, payload) => fn(payload)),
  send: (id, text) => ipcRenderer.invoke('quick:send', { id, text }),
  mute: (id, seconds) => ipcRenderer.invoke('quick:mute', { id, seconds }),
  openChat: (id) => ipcRenderer.send('quick:open-chat', id),
  close: (id) => ipcRenderer.send('quick:close', id),
  typing: (id) => ipcRenderer.send('quick:typing', id),
  idle: (id) => ipcRenderer.send('quick:idle', id),
  hold: (id, reason, on) => ipcRenderer.send('quick:hold', { id, reason, on: !!on }),
  resize: (height) => ipcRenderer.send('quick:resize', height),
  i18n: Object.freeze({
    locale: translator.locale,
    direction: translator.t('$meta.direction'),
    t: (key, variables) => translator.t(key, variables),
    source: (value, variables) => translator.source(value, variables)
  })
});
