/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Shell (BrowserWindow local) + uma WebContentsView por conta do WhatsApp.
 * Cada conta usa uma sessao isolada (persist:wa-<id>), o que permite
 * multiplos numeros logados ao mesmo tempo.
 */
const { BrowserWindow, WebContentsView, shell, session, nativeImage, app } = require('electron');
const path = require('path');
const fs = require('fs');
const i18n = require('../shared/i18n');

const ROOT = path.join(__dirname, '..', '..');
const WA_URL = 'https://web.whatsapp.com/';
// A view do WhatsApp ocupa a janela inteira: os controles do WA X sao injetados
// dentro da propria barra de navegacao do WhatsApp Web.
const RAIL_WIDTH = 0;

let mainWin = null;
let settingsWin = null;
let userAgent = '';
let storeRef = null;
let devMode = false;
let languageMode = { locale: null };
const languageTasks = [];
let collectLanguageTasks = false;
const views = new Map(); // accountId -> { view, ready }
let activeId = null;

function setUserAgent(ua) { userAgent = ua; }
function setLanguageMode(mode) {
  languageMode = {
    locale: mode && mode.locale || null
  };
}

function acceptLanguages() {
  const locale = languageMode.locale && languageMode.locale.locale;
  if (!locale) return '';
  const base = locale.split('-')[0];
  return [...new Set([locale, base])].join(',');
}

async function configureWhatsAppLanguage(ses) {
  const descriptor = languageMode.locale;
  if (!descriptor) return ses.setUserAgent(userAgent);
  ses.setUserAgent(userAgent, acceptLanguages());
  // Remove primeiro para nao deixar duas variantes (host-only e domain) com o
  // mesmo nome. Apenas a preferencia de idioma e tocada; o restante da sessao,
  // inclusive autenticacao e bancos locais, permanece intacto.
  await ses.cookies.remove(WA_URL, 'wa_web_lang_pref');
  await ses.cookies.set({
    url: WA_URL,
    name: 'wa_web_lang_pref',
    value: descriptor.whatsappLocale,
    path: '/',
    secure: true,
    sameSite: 'lax',
    expirationDate: Math.floor(Date.now() / 1000) + 4 * 7 * 24 * 60 * 60
  });
}

// ---------------------------------------------------------------------------
// Janela principal
// ---------------------------------------------------------------------------
async function createMain({ store, isDev }) {
  storeRef = store;
  devMode = !!isDev;
  const bounds = store.get('windowBounds') || { width: 1200, height: 800 };

  mainWin = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 760,
    minHeight: 520,
    show: !store.get('settings.startMinimized'),
    backgroundColor: '#111b21',
    autoHideMenuBar: true,
    icon: iconPath(),
    title: 'WhatsApp Xtra',
    alwaysOnTop: !!store.get('settings.alwaysOnTop'),
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'shell-preload.js'),
      additionalArguments: [`--wxtra-locale=${i18n.getLocale()}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  if (bounds.maximized) mainWin.maximize();
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    require('./browser').open(url);
    return { action: 'deny' };
  });
  await mainWin.loadFile(path.join(ROOT, 'src', 'shell', 'index.html'));
  // O DevTools automatico NAO abre aqui: esta janela e so o shell (splash,
  // tela de erro e o audio das notificacoes). O que interessa depurar e a
  // pagina do WhatsApp, que vive numa WebContentsView propria — abrir o do
  // shell dava a impressao de um DevTools "travado no splash".
  // Ctrl+Shift+I continua abrindo o do shell pelo menu, se precisar.

  mainWin.on('resize', () => { layout(); persistBounds(); });
  mainWin.on('move', persistBounds);
  mainWin.on('maximize', () => { layout(); persistBounds(); });
  mainWin.on('unmaximize', () => { layout(); persistBounds(); });

  mainWin.on('close', (e) => {
    if (!app.isQuittingApp && store.get('settings.closeToTray')) {
      e.preventDefault();
      mainWin.hide();
    } else {
      persistBounds();
      store.saveNow();
    }
  });

  mainWin.on('focus', () => broadcastToViews('wa:window-focus', true));
  mainWin.on('blur', () => broadcastToViews('wa:window-focus', false));

  // Cria as views das contas salvas
  const accounts = store.get('accounts', []);
  collectLanguageTasks = true;
  for (const acc of accounts) createAccountView(acc.id);
  await Promise.allSettled(languageTasks.splice(0));
  collectLanguageTasks = false;
  switchAccount(store.get('activeAccount') || accounts[0].id);

  return mainWin;
}

function persistBounds() {
  if (!mainWin || mainWin.isDestroyed()) return;
  const maximized = mainWin.isMaximized();
  if (!maximized) {
    const b = mainWin.getBounds();
    storeRef.set('windowBounds', { ...b, maximized: false });
  } else {
    const prev = storeRef.get('windowBounds') || {};
    storeRef.set('windowBounds', { ...prev, maximized: true });
  }
}

// ---------------------------------------------------------------------------
// Views por conta
// ---------------------------------------------------------------------------
function createAccountView(accountId) {
  if (views.has(accountId)) return views.get(accountId).view;

  const ses = session.fromPartition(`persist:wa-${accountId}`);
  const languageReady = configureWhatsAppLanguage(ses);
  if (collectLanguageTasks) languageTasks.push(languageReady);
  hardenSession(ses);

  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'wa-preload.js'),
      additionalArguments: [
        `--wxtra-account=${accountId}`,
        `--wxtra-no-wajs=${storeRef.get('settings.disableWaJs') ? '1' : '0'}`,
        `--wxtra-locale=${i18n.getLocale()}`
      ],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true, // renderiza conteudo remoto: sem o sandbox do Chromium um bug vira acesso ao PC
      session: ses,
      spellcheck: !!storeRef.get('settings.spellcheck'),
      backgroundThrottling: false
    }
  });
  // Um WebContentsView novo usa branco por padrao. Mantemos a view invisivel
  // ate o primeiro carregamento terminar para que o shell (escuro) apareca
  // no lugar de um grande retangulo branco durante a abertura.
  view.setBackgroundColor('#111b21');
  view.setVisible(false);

  const wc = view.webContents;
  wc.setUserAgent(userAgent);
  wc.setVisualZoomLevelLimits(1, 3).catch(() => {});

  // Links externos sempre saem para o navegador do sistema
  const browser = require('./browser');
  // Host EXATO: um prefixo (^https://web.whatsapp.com) aceitaria tambem
  // https://web.whatsapp.com.site-malicioso.com, aberto com a sessao e o preload.
  const INTERNAL_HOSTS = new Set(['web.whatsapp.com', 'call.whatsapp.com']);
  const isInternal = (u) => {
    if (u === 'about:blank') return true;
    try { const p = new URL(String(u)); return p.protocol === 'https:' && !p.username && !p.password && INTERNAL_HOSTS.has(p.hostname); }
    catch (_) { return false; }
  };

  wc.setWindowOpenHandler(({ url }) => {
    // Ligacoes de voz/video pedem uma janela propria via window.open. Negar
    // fazia o WhatsApp exibir "Permitir pop-ups" e a chamada nao abria. Aqui
    // ela vira uma janela do proprio app: mesma sessao (permissoes de camera e
    // microfone ja liberadas), tema escuro e sem barra de menu.
    if (isInternal(url)) {
      return {
        action: 'allow',
        outlivesOpener: false,
        overrideBrowserWindowOptions: {
          width: 960, height: 660, minWidth: 460, minHeight: 340,
          backgroundColor: '#111b21', autoHideMenuBar: true, useContentSize: true,
          icon: iconPath(), title: 'WhatsApp Xtra',
          webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true, // sem preload: nada a ler do disco
            backgroundThrottling: false,
            autoplayPolicy: 'no-user-gesture-required'
          }
        }
      };
    }
    browser.open(url);
    return { action: 'deny' };
  });

  // A janela nasce com o menu da aplicacao; numa chamada ele so atrapalha.
  wc.on('did-create-window', (child) => {
    try {
      child.setMenuBarVisibility(false);
      child.setBackgroundColor('#111b21');
      child.center();
    } catch (_) {}
  });
  wc.on('will-navigate', (e, url) => {
    if (!isInternal(url)) { e.preventDefault(); browser.open(url); }
  });
  wc.on('will-redirect', (e, url) => {
    if (!isInternal(url)) { e.preventDefault(); browser.open(url); }
  });
  wc.on('will-frame-navigate', (e) => {
    if (e.isMainFrame && !isInternal(e.url)) { e.preventDefault(); browser.open(e.url); }
  });

  // A view fica escondida enquanto o WhatsApp mostra a propria tela de
  // carregamento — quem aparece nesse intervalo e o splash do shell, com a
  // marca, o aviso de criptografia e a versao. O codigo injetado avisa por
  // `wa:ui-ready` assim que a interface (conversas ou login) esta montada.
  // O temporizador e rede de seguranca: sem ele uma versao futura do WhatsApp
  // que quebre a deteccao deixaria o usuario preso no splash.
  const revealFallback = setTimeout(() => revealAccount(accountId, 'tempo limite'), 25000);
  wc.on('did-finish-load', () => {
    injectRuntime(accountId).catch((err) => console.error('[inject]', err.message));
  });
  wc.once('destroyed', () => clearTimeout(revealFallback));

  // Mensagens do codigo injetado aparecem no terminal (util para diagnosticar).
  // A assinatura mudou entre versoes do Electron: aceita as duas.
  wc.on('console-message', function (...args) {
    const d = args[0];
    const isNew = d && typeof d === 'object' && 'message' in d;
    const message = isNew ? d.message : args[2];
    const level = isNew ? d.level : args[1];
    const text = String(message || '');
    // Erros do proprio WhatsApp tambem entram: sem eles nao da para diagnosticar
    // falhas de envio, que acontecem dentro do codigo da pagina.
    const isError = level === 'error' || level === 3;
    if (/\[WX\]/.test(text)) console.log('[page]', text.slice(0, 500));
    else if (isError) console.log('[page:error]', text.slice(0, 500));
  });
  wc.on('render-process-gone', () => {
    setTimeout(() => { try { wc.reload(); } catch (_) {} }, 1500);
  });
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) {
      // Some com a view para o aviso do shell aparecer
      errorMode = true;
      layout();
      sendToShell('wa:load-error', { accountId, code, desc });
      setTimeout(() => { try { wc.loadURL(WA_URL); } catch (_) {} }, 4000);
    }
  });
  wc.on('did-finish-load', () => { errorMode = false; layout(); });

  const dict = storeRef.get('settings.spellcheckLanguages', []);
  try { ses.setSpellCheckerLanguages((dict.length ? dict : [i18n.getLocale()]).filter(Boolean)); } catch (_) {}
  require('./menu').attachSpellCheckMenu(wc);

  // `npm run dev` inspeciona a WebContentsView do WhatsApp (nao o shell de
  // splash), em uma janela destacada para nao cobrir a interface do app.
  if (devMode) {
    wc.once('did-finish-load', () => {
      if (accountId !== (storeRef.get('activeAccount') || accountId)) return;
      try { wc.openDevTools({ mode: 'detach' }); } catch (_) {}
    });
  }

  views.set(accountId, { view, ready: false });
  languageReady.catch((error) => console.warn('[i18n] WhatsApp locale:', error.message))
    .finally(() => wc.loadURL(WA_URL, { userAgent }));
  return view;
}

function hardenSession(ses) {
  // Permissoes: liberamos apenas o que o WhatsApp Web realmente precisa
  const ALLOW = new Set(['notifications', 'media', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'display-capture', 'audioCapture', 'videoCapture', 'persistent-storage']);
  // Camera, microfone, captura de tela e area de transferencia so para o
  // proprio WhatsApp: a origem de quem pede tambem conta, nao so o tipo.
  const WA_HOST = /(^|\.)whatsapp\.(com|net)$/i;
  const hostOf = (u) => { try { return new URL(String(u)).hostname; } catch (_) { return ''; } };
  ses.setPermissionRequestHandler((wc, permission, cb, details) =>
    cb(ALLOW.has(permission) && WA_HOST.test(hostOf((details && details.requestingUrl) || (wc && wc.getURL()) || ''))));
  ses.setPermissionCheckHandler((wc, permission, origin) =>
    ALLOW.has(permission) && WA_HOST.test(hostOf(origin || (wc && wc.getURL()) || '')));

  // Remove o banner "baixe o app" mantendo o Referer correto
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    details.requestHeaders['User-Agent'] = userAgent;
    if (acceptLanguages()) {
      details.requestHeaders['Accept-Language'] = acceptLanguages();
    }
    cb({ requestHeaders: details.requestHeaders });
  });
}

/**
 * A injecao dos scripts acontece no preload (wa-preload.js), que roda em
 * document_start. Aqui apenas entregamos as configuracoes e o zoom depois
 * que a pagina termina de carregar.
 */
function injectRuntime(accountId) {
  const entry = views.get(accountId);
  if (!entry) return Promise.resolve();
  entry.loaded = true;
  entry.ready = false; // so vira true quando o boot.js avisar que o WPP subiu
  // Pequeno atraso: o bundle escuta o canal apos o DOMContentLoaded
  setTimeout(() => { pushSettings(accountId); applyZoom(accountId); }, 800);
  return Promise.resolve();
}

/**
 * Tira a view de tras do splash do shell. Idempotente: chega tanto do sinal da
 * pagina quanto do temporizador de seguranca.
 */
function revealAccount(accountId, source) {
  const entry = views.get(accountId);
  if (!entry || entry.revealed) return;
  entry.revealed = true;
  entry.view.setVisible(true);
  console.log(`[WA X] conta ${accountId}: interface visivel (${source || 'sinal'})`);
}

/** Marcado pelo boot.js via IPC quando o WhatsApp esta logado e pronto. */
function setReady(accountId, ready) {
  const entry = views.get(accountId);
  if (entry) entry.ready = !!ready;
}

function isReady(accountId) {
  const entry = views.get(accountId);
  return !!(entry && entry.ready);
}

function accountIds() {
  return Array.from(views.keys());
}

// ---------------------------------------------------------------------------
// Layout / troca de conta
// ---------------------------------------------------------------------------
let errorMode = false;

function layout() {
  if (!mainWin || mainWin.isDestroyed()) return;
  const { width, height } = mainWin.getContentBounds();
  for (const [id, entry] of views) {
    if (id === activeId && !errorMode) entry.view.setBounds({ x: RAIL_WIDTH, y: 0, width: Math.max(0, width - RAIL_WIDTH), height });
    else entry.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  }
}

/**
 * Conta na tela roda sem limites; as demais ficam com os timers/animacoes do
 * WhatsApp estrangulados pelo Chromium. Mensagens continuam chegando (o
 * websocket nao e afetado) e as notificacoes saem normalmente — so o trabalho
 * de fundo da interface deixa de competir por CPU. Desligavel em
 * settings.throttleInactiveAccounts.
 */
function applyThrottling() {
  const on = storeRef.get('settings.throttleInactiveAccounts', true) !== false;
  for (const [id, entry] of views) {
    try { entry.view.webContents.setBackgroundThrottling(on ? id !== activeId : false); } catch (_) {}
  }
}

function switchAccount(accountId) {
  if (!views.has(accountId)) createAccountView(accountId);
  const contentView = mainWin.contentView;
  for (const [id, entry] of views) {
    const attached = contentView.children.includes(entry.view);
    if (id === accountId && !attached) contentView.addChildView(entry.view);
    if (id !== accountId && attached) contentView.removeChildView(entry.view);
  }
  activeId = accountId;
  storeRef.set('activeAccount', accountId);
  applyThrottling();
  layout();
  sendToShell('wa:account-switched', accountId);
  const entry = views.get(accountId);
  if (entry) entry.view.webContents.focus();
}

function addAccount(account) {
  createAccountView(account.id);
  switchAccount(account.id);
}

function removeAccount(accountId) {
  const entry = views.get(accountId);
  if (!entry) return;
  try { mainWin.contentView.removeChildView(entry.view); } catch (_) {}
  try { entry.view.webContents.close(); } catch (_) {}
  views.delete(accountId);
  session.fromPartition(`persist:wa-${accountId}`).clearStorageData().catch(() => {});
}

function getActiveWebContents() {
  const entry = views.get(activeId);
  return entry ? entry.view.webContents : null;
}

// Mesmo com uma WebContentsView ativa, o foco real continua sendo da janela
// nativa. Este e o unico criterio usado para suprimir popups de notificacao.
function isMainFocused() {
  return !!(mainWin && !mainWin.isDestroyed() && mainWin.isVisible() && mainWin.isFocused());
}

function eachView(fn) {
  for (const [id, entry] of views) fn(entry.view.webContents, id);
}

function broadcastToViews(channel, payload) {
  eachView((wc) => { try { wc.send(channel, payload); } catch (_) {} });
}

function sendToShell(channel, payload) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send(channel, payload);
}

function pushSettings(accountId) {
  // A pagina so precisa saber SE ha PIN; quem confere e o processo principal
  const settings = Object.assign({}, storeRef.get('settings'), { lockPin: '', lockPinSet: !!storeRef.get('settings.lockPin') });
  const payload = {
    settings,
    quickReplies: storeRef.get('quickReplies', []),
    labels: storeRef.get('labels', []),
    chatLabels: storeRef.get('chatLabels', {}),
    notes: storeRef.get('notes', {}),
    // Conta recem-criada que ainda nao leu o QR: a pagina usa isso para
    // oferecer o cancelamento (a tela de login do WhatsApp nao tem volta).
    pendingAccount: storeRef.get('pendingAccount', null)
  };
  if (accountId) {
    const entry = views.get(accountId);
    if (entry) entry.view.webContents.send('wa:settings', payload);
  } else {
    broadcastToViews('wa:settings', payload);
  }
}

function applyZoom(accountId) {
  const z = Number(storeRef.get('settings.zoomFactor', 1)) || 1;
  if (accountId) {
    const entry = views.get(accountId);
    if (entry) entry.view.webContents.setZoomFactor(z);
  } else {
    eachView((wc) => wc.setZoomFactor(z));
  }
}

// ---------------------------------------------------------------------------
// Janela de configuracoes
// ---------------------------------------------------------------------------
function openSettings(section) {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.focus();
    if (section) settingsWin.webContents.send('settings:goto', section);
    return settingsWin;
  }
  settingsWin = new BrowserWindow({
    width: 940,
    height: 720,
    minWidth: 720,
    minHeight: 520,
    parent: mainWin,
    title: i18n.t('window.preferencesTitle'),
    backgroundColor: '#111b21',
    autoHideMenuBar: true,
    icon: iconPath(),
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'shell-preload.js'),
      additionalArguments: [`--wxtra-locale=${i18n.getLocale()}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  settingsWin.webContents.setWindowOpenHandler(({ url }) => {
    require('./browser').open(url);
    return { action: 'deny' };
  });
  settingsWin.loadFile(path.join(ROOT, 'src', 'settings', 'index.html'));
  settingsWin.once('ready-to-show', () => {
    settingsWin.show();
    if (section) settingsWin.webContents.send('settings:goto', section);
  });
  settingsWin.on('closed', () => { settingsWin = null; });
  return settingsWin;
}

function iconPath() {
  const p = path.join(ROOT, 'assets', 'icon.png');
  return fs.existsSync(p) ? nativeImage.createFromPath(p) : undefined;
}

function showMain() {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function getMain() { return mainWin; }
function getSettingsWin() { return settingsWin; }

module.exports = {
  setUserAgent, setLanguageMode, createMain, showMain, getMain, getSettingsWin,
  switchAccount, addAccount, removeAccount, createAccountView,
  getActiveWebContents, isMainFocused, eachView, broadcastToViews, sendToShell,
  pushSettings, applyZoom, openSettings, layout, injectRuntime,
  setReady, isReady, revealAccount, accountIds, getActiveId: () => activeId,
  WA_URL, RAIL_WIDTH
};
