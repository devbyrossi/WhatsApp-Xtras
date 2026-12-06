/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
const { app, BrowserWindow, dialog, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');
const { getStore } = require('./store');
const i18n = require('../shared/i18n');

// ---------------------------------------------------------------------------
// Instancia unica: segundo start apenas foca a janela existente
// ---------------------------------------------------------------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Migracao unica: o app se chamava "WhatsApp Xtra". O nome do produto decide
// a pasta em userData (%APPDATA%/<nome> no Windows, ~/.config/<nome> no
// Linux), entao o rename por si so faria o app "esquecer" sessoes e
// configuracoes de quem ja tinha a versao antiga instalada. Roda antes de
// getStore() para que a store ja leia do lugar certo na primeira inicializacao.
// Idempotente: so copia se a pasta nova ainda nao existir.
// ---------------------------------------------------------------------------
(function migrateFromWhatsAppPlus() {
  try {
    const oldDir = path.join(app.getPath('appData'), 'WhatsApp Xtra');
    const newDir = app.getPath('userData'); // ja resolve para ".../WhatsApp Xtra"
    if (fs.existsSync(newDir) || !fs.existsSync(oldDir)) return;
    fs.cpSync(oldDir, newDir, { recursive: true });
    console.log('[migracao] dados de "WhatsApp Xtra" copiados para "WhatsApp Xtra"');
  } catch (err) {
    console.warn('[migracao] falhou, seguindo com pasta nova vazia:', err.message);
  }
})();

const store = getStore();
const isDev = process.argv.includes('--dev');
const localeOverride = (process.argv.find((arg) => arg.startsWith('--locale=')) || '').slice('--locale='.length);
const storedLanguage = String(store.get('settings.language', 'system') || 'system');

// A escolha manual tambem deve existir no Chromium antes de `ready`: assim o
// navigator.language e os processos renderizadores do WhatsApp nascem com o
// locale correto. A interface do Xtra continua usando os catalogos JSON.
if (localeOverride || storedLanguage !== 'system') {
  const requested = localeOverride || storedLanguage;
  app.commandLine.appendSwitch('lang', i18n.resolveLocale(requested));
}

// Aceleracao por hardware precisa ser decidida antes do ready
if (store.get('settings.hardwareAcceleration') === false) {
  app.disableHardwareAcceleration();
}

// Os sons de notificacao tocam na janela shell, que nunca recebe clique:
// sem isso o Chromium bloqueia o autoplay.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Linux: Wayland/PipeWire para compartilhar tela e notificacoes decentes
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer');
  app.commandLine.appendSwitch('gtk-version', '3');
}

// WhatsApp Web checa a plataforma; mantemos um UA de Chrome desktop estavel
const CHROME_VERSION = process.versions.chrome.split('.')[0];
const PLATFORM_UA = process.platform === 'win32'
  ? 'Windows NT 10.0; Win64; x64'
  : 'X11; Linux x86_64';
const USER_AGENT = `Mozilla/5.0 (${PLATFORM_UA}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_VERSION}.0.0.0 Safari/537.36`;

app.setAppUserModelId('com.whatsappxtra.app');
app.name = 'WhatsApp Xtra';
app.setAboutPanelOptions({
  applicationName: 'WhatsApp Xtra',
  applicationVersion: app.getVersion(),
  copyright: 'Copyright © 2026 Vinicius Rossi',
  website: 'https://github.com/devbyrossi'
});

// Carregado apos o ready para evitar require circular no boot
let windows = null;
let tray = null;
let scheduler = null;

// Janelas locais (shell, preferencias, popup) tem IPC privilegiado: nao podem
// navegar para fora do arquivo local nem abrir janelas, e <webview> e proibido.
app.on('web-contents-created', (_e, wc) => {
  wc.setWindowOpenHandler(() => ({ action: 'deny' })); // as views de conta definem o proprio depois
  wc.on('will-navigate', (event, url) => {
    if (wc.getURL().startsWith('file://') && !url.startsWith('file://')) event.preventDefault();
  });
  wc.on('will-attach-webview', (event) => event.preventDefault());
});

app.on('second-instance', () => {
  if (windows) windows.showMain();
});

app.whenReady().then(async () => {
  // Abre os dados cifrados antes de qualquer leitura de contas/agendamentos
  store.unlock();
  // `getPreferredSystemLanguages()` representa a preferencia de interface do
  // usuario melhor que o formato regional. Um argumento de desenvolvimento ou
  // uma escolha persistida vencem a deteccao automatica.
  const systemLocale = (app.getPreferredSystemLanguages && app.getPreferredSystemLanguages()[0])
    || app.getLocale();
  const selectedLanguage = localeOverride || String(store.get('settings.language', 'system') || 'system');
  const activeLocale = i18n.setLocale(selectedLanguage === 'system' ? systemLocale : selectedLanguage);
  if (!localeOverride && selectedLanguage !== 'system' && selectedLanguage !== activeLocale) {
    store.set('settings.language', activeLocale);
  }
  const spellcheck = store.get('settings.spellcheckLanguages', []);
  if (!spellcheck.length || (spellcheck.length === 2 && spellcheck[0] === 'pt-BR' && spellcheck[1] === 'en-US')) {
    store.set('settings.spellcheckLanguages', i18n.t('defaults.spellcheckLanguages'));
  }
  if (!store.get('localeInitialized')) {
    store.set('accounts', [{ id: 'default', name: i18n.t('defaults.accountName'), color: '#25D366', badge: 0, muted: false }]);
    store.set('quickReplies', [
      { id: 'qr1', shortcut: i18n.t('defaults.greetingShortcut'), title: i18n.t('defaults.greetingTitle'), text: i18n.t('defaults.greetingText') },
      { id: 'qr2', shortcut: i18n.t('defaults.thanksShortcut'), title: i18n.t('defaults.thanksTitle'), text: i18n.t('defaults.thanksText') },
      { id: 'qr3', shortcut: i18n.t('defaults.hoursShortcut'), title: i18n.t('defaults.hoursTitle'), text: i18n.t('defaults.hoursText') }
    ]);
    store.set('settings.spellcheckLanguages', i18n.t('defaults.spellcheckLanguages'));
    store.set('localeInitialized', true);
  }
  windows = require('./windows');
  tray = require('./tray');
  scheduler = require('./scheduler');

  windows.setUserAgent(USER_AGENT);
  windows.setLanguageMode({
    locale: i18n.getLocaleDescriptor(activeLocale)
  });

  const msgdb = require('./msgdb');
  const sounds = require('./sounds');
  const browser = require('./browser');
  const quickreply = require('./quickreply');
  msgdb.init();
  sounds.init({ windows, store });
  browser.init({ store });
  quickreply.init({ store, windows });

  require('./ipc').register({ store, windows, scheduler, msgdb, sounds, browser, USER_AGENT, isDev });
  require('./menu').build({ store, windows, isDev });

  applyTheme();

  await windows.createMain({ store, isDev });
  tray.create({ store, windows });
  scheduler.start({ store, windows });
  require('./shortcuts').register({ store, windows });
  require('./autolaunch').sync(store);
  require('./updater').init({ windows });

  // Limpeza do historico: uma vez no boot e depois a cada 6 horas
  const pruneNow = () => msgdb.prune({
    recentDays: store.get('settings.keepRecentDays', 7),
    deletedDays: store.get('settings.keepDeletedDays', 0)
  });
  setTimeout(pruneNow, 30000);
  setInterval(pruneNow, 6 * 3600 * 1000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) windows.createMain({ store, isDev });
    else windows.showMain();
  });
});

function applyTheme() {
  const t = store.get('settings.theme', 'system');
  nativeTheme.themeSource = t === 'light' ? 'light' : (t === 'system' ? 'system' : 'dark');
}

app.on('window-all-closed', () => {
  // No Windows/Linux mantemos vivo se a bandeja estiver habilitada
  if (!store.get('settings.closeToTray')) app.quit();
});

app.on('before-quit', () => {
  app.isQuittingApp = true;
  store.saveNow();
  try { require('./msgdb').flushAll(); } catch (_) {}
});

process.on('uncaughtException', (err) => {
  console.error('[main] uncaught:', err);
  if (isDev) dialog.showErrorBox(i18n.t('errors.unexpected'), String(err && err.stack || err));
});

module.exports = { USER_AGENT, isDev, appRoot: path.join(__dirname, '..', '..') };
