/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Tudo que o preload do WhatsApp precisa ler do disco. A view carrega conteudo
 * remoto, entao roda com `sandbox: true` — e um preload em sandbox nao tem `fs`.
 * O processo principal le os arquivos e entrega pronto por IPC sincrono.
 */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const i18n = require('../shared/i18n');

const ROOT = path.join(__dirname, '..', '..');
const ORDER = ['core.js', 'ui.js', 'wpp.js', 'nav.js', 'features.js', 'dashboard.js', 'tools.js', 'boot.js'];
let cache = null;

const png = (file) => {
  try { return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); } catch (_) { return ''; }
};

function waJsSource() {
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'wa-js', 'wppconnect-wa.js') : null,
    path.join(ROOT, 'node_modules', '@wppconnect', 'wa-js', 'dist', 'wppconnect-wa.js'),
    path.join(ROOT, 'vendor', 'wppconnect-wa.js')
  ];
  for (const file of candidates) {
    try { if (file && fs.existsSync(file)) return fs.readFileSync(file, 'utf8'); } catch (_) {}
  }
  return '';
}

function build() {
  const dir = path.join(ROOT, 'src', 'inject');
  const parts = [];
  for (const f of ORDER) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) parts.push(`/* ---- ${f} ---- */\n` + fs.readFileSync(p, 'utf8'));
  }
  return {
    appVersion: app.getVersion(),
    logoDataUrl: png(path.join(ROOT, 'assets', 'icon.png')),
    // Versao branca: o icone da barra do WhatsApp fica sobre fundo escuro
    navLogoDataUrl: png(path.join(ROOT, 'assets', 'xtras-white.png')),
    waJs: waJsSource(),
    parts
  };
}

/** Empacotado: le uma vez. Em desenvolvimento le sempre, para o reload pegar edicoes. */
function get(locale) {
  if (!cache || !app.isPackaged) cache = build();
  return Object.assign({}, cache, { i18n: i18n.getBundle(locale) });
}

module.exports = { get };
