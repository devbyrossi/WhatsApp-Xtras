/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Janela de resposta rapida.
 *
 * O Windows nao expoe resposta inline em toast para o Electron (a API
 * `hasReply` do Notification so existe no macOS, e o toast nativo com campo de
 * texto exige AUMID registrado por instalador). Em vez disso mostramos uma
 * janelinha propria no canto inferior direito, empilhando ate MAX_CARDS avisos.
 *
 * O estado vive aqui (fonte da verdade) e e empurrado inteiro para a pagina a
 * cada mudanca; o renderer so desenha. A altura da janela acompanha o conteudo
 * — janela transparente maior que o conteudo capturaria cliques em area vazia.
 */
const { BrowserWindow, screen, ipcMain, net } = require('electron');
const path = require('path');
const i18n = require('../shared/i18n');

// ------------------------------------------------------------------ avatar
// A janela do popup so aceita imagem `data:` (CSP) e a foto do WhatsApp e uma
// URL assinada de pps.whatsapp.net. Baixamos aqui, no main, e entregamos pronto.
const avatarCache = new Map();     // url -> data URL
const avatarPending = new Map();   // url -> Promise (uma busca por URL)
const AVATAR_MAX = 512 * 1024;

function resolveAvatar(url) {
  if (avatarCache.has(url)) return Promise.resolve(avatarCache.get(url));
  if (avatarPending.has(url)) return avatarPending.get(url);
  const job = (async () => {
    // So o CDN do WhatsApp: a URL vem da pagina, nao e confiavel por si so
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)whatsapp\.net$/.test(u.hostname)) return '';
    const res = await net.fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > AVATAR_MAX) return '';
    const mime = (res.headers.get('content-type') || 'image/jpeg').split(';')[0];
    const data = `data:${mime};base64,${buf.toString('base64')}`;
    avatarCache.set(url, data);
    if (avatarCache.size > 100) avatarCache.delete(avatarCache.keys().next().value);
    return data;
  })().catch(() => '').finally(() => avatarPending.delete(url)); // falha nao fica em cache: tenta na proxima
  avatarPending.set(url, job);
  return job;
}

const ROOT = path.join(__dirname, '..', '..');
const WIDTH = 392;
const MIN_HEIGHT = 96;
const MARGIN = 16;
// Teto da pilha: sem isso uma conversa movimentada empurraria os cards para
// fora da tela. Ao estourar, o mais antigo sai.
const MAX_CARDS = 4;

let win = null;
let store = null;
let windows = null;
let items = [];              // [{ id, accountId, chatId, title, messages, avatar, isGroup }]
const timers = new Map();    // id -> timeout
let contentHeight = MIN_HEIGHT;
let seq = 0;
let rendererFailed = false;

function init(deps) {
  store = deps.store;
  windows = deps.windows;

  ipcMain.on('quick:close', (_e, id) => (id ? dismiss(id) : hideAll()));

  ipcMain.on('quick:open-chat', (_e, id) => {
    const it = byId(id);
    if (!it) return;
    dismiss(id);
    windows.showMain();
    if (it.accountId && it.accountId !== store.get('activeAccount')) windows.switchAccount(it.accountId);
    setTimeout(() => {
      const wc = windows.getActiveWebContents();
      if (wc) wc.send('wa:open-chat', it.chatId);
    }, 250);
  });

  ipcMain.handle('quick:send', async (_e, { id, text }) => {
    const it = byId(id);
    if (!it) return { ok: false, error: i18n.t('errors.noActiveMessage') };
    const res = await callPage(it.accountId, 'wa:quick-send', 'quick:send-result', {
      chatId: it.chatId, text
    });
    return res;
  });

  ipcMain.handle('quick:mute', async (_e, { id, seconds }) => {
    const it = byId(id);
    if (!it) return { ok: false, error: i18n.t('errors.noActiveMessage') };
    const res = await callPage(it.accountId, 'wa:quick-mute', 'quick:mute-result', {
      chatId: it.chatId, seconds
    });
    if (res && res.ok) dismiss(id);
    return res;
  });

  // Enquanto o usuario digita naquele card, ele nao se fecha sozinho
  ipcMain.on('quick:typing', (_e, id) => hold(id, 'typing', true));
  ipcMain.on('quick:idle', (_e, id) => hold(id, 'typing', false));
  // Mouse em cima ou foco no campo tambem seguram o card
  ipcMain.on('quick:hold', (_e, { id, reason, on }) => hold(id, reason || 'hover', on));

  ipcMain.on('quick:resize', (_e, h) => {
    contentHeight = Math.max(MIN_HEIGHT, Math.round(Number(h) || MIN_HEIGHT));
    position();
  });
}

function byId(id) { return items.find((i) => i.id === id) || null; }

/**
 * Pede algo a pagina da conta e espera a resposta correlacionada por reqId.
 * Sem o reqId, duas acoes simultaneas (dois cards) se confundiriam.
 */
function callPage(accountId, outChannel, resultChannel, payload) {
  let target = null;
  windows.eachView((wc, id) => { if (id === accountId) target = wc; });
  if (!target) return Promise.resolve({ ok: false, error: i18n.t('errors.accountNotLoaded') });

  return new Promise((resolve) => {
    const reqId = 'q' + (++seq) + Date.now().toString(36);
    const done = (_ev, res) => {
      if (!res || res.reqId !== reqId) return;
      ipcMain.removeListener(resultChannel, done);
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(() => {
      ipcMain.removeListener(resultChannel, done);
      resolve({ ok: false, error: i18n.t('errors.pageDidNotRespond') });
    }, 20000);

    ipcMain.on(resultChannel, done);
    target.send(outChannel, Object.assign({ reqId }, payload));
  });
}

function ensureWindow() {
  if (win && !win.isDestroyed()) return win;

  rendererFailed = false;
  win = new BrowserWindow({
    width: WIDTH,
    height: contentHeight,
    show: false,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: true,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'quick-preload.js'),
      additionalArguments: [`--wxtra-locale=${i18n.getLocale()}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadFile(path.join(ROOT, 'src', 'quickreply', 'index.html')).catch((err) => {
    rendererFailed = true;
    console.warn('[quickreply] nao foi possivel carregar:', err.message);
  });
  win.webContents.on('render-process-gone', () => { rendererFailed = true; });
  win.webContents.on('did-fail-load', () => { rendererFailed = true; });
  win.webContents.on('did-finish-load', () => { rendererFailed = false; });
  win.on('closed', () => { win = null; });
  // Perder o foco nao deve matar o que o usuario ja escreveu: damos folga.
  // Perder o foco encurta a espera, menos nos cards presos (digitando/mouse)
  win.on('blur', () => { for (const it of items) scheduleDismiss(it.id, 6000); });
  return win;
}

function position() {
  if (!win || win.isDestroyed()) return;
  const { workArea } = screen.getPrimaryDisplay();
  const height = Math.min(contentHeight, workArea.height - MARGIN * 2);
  win.setBounds({
    // Canto inferior direito, crescendo para cima conforme a pilha aumenta.
    x: workArea.x + workArea.width - WIDTH - MARGIN,
    y: workArea.y + workArea.height - height - MARGIN,
    width: WIDTH,
    height
  });
}

/** Mostra (ou atualiza) uma mensagem para resposta rapida. */
function show(payload) {
  if (!store.get('settings.quickReplyPopup')) return false;
  if (!payload || !payload.chatId) return false;

  const message = {
    body: payload.body || '',
    thumb: payload.thumb || '',
    time: Number(payload.time) || Date.now()
  };

  // So aparece quando o app esta minimizado, escondido ou sem foco.
  const appIsForeground = windows.isMainFocused();
  if (appIsForeground) return false;

  // Mensagens seguidas da mesma conversa atualizam o card em vez de empilhar.
  // A conta entra na comparacao: o mesmo contato falando com duas contas sao
  // duas conversas, e responder pelo card errado enviaria pela conta errada.
  const account = payload.accountId || store.get('activeAccount');
  const existing = items.find((i) => i.chatId === payload.chatId && i.accountId === account);
  if (existing) {
    existing.title = payload.title || existing.title;
    existing.accountName = payload.accountName || existing.accountName;
    existing.accountAvatar = payload.accountAvatar || existing.accountAvatar;
    existing.accountColor = payload.accountColor || existing.accountColor;
    const previous = existing.messages || [{
      body: existing.body || '', thumb: existing.thumb || '', time: existing.time || Date.now()
    }];
    // Mantem as ultimas mensagens da mesma conversa no mesmo card. O teto
    // evita que uma enxurrada de mensagens ocupe a tela inteira.
    existing.messages = previous.concat(message).slice(-4);
    existing.body = message.body;
    if (payload.avatar) existing.avatar = payload.avatar;
    else if (!existing.avatar && avatarCache.has(payload.avatarUrl)) existing.avatar = avatarCache.get(payload.avatarUrl);
    // A miniatura e sempre a da ultima mensagem: limpa se a nova nao tiver
    existing.thumb = payload.thumb || '';
    existing.time = message.time;
    existing.unread = (existing.unread || 1) + 1;
    scheduleDismiss(existing.id);
  } else {
    const item = {
      id: 'n' + (++seq) + Date.now().toString(36),
      accountId: account,
      // Vazios quando so existe uma conta: sem varias contas nao ha o que
      // desambiguar, e o selo viraria enfeite.
      accountName: payload.accountName || '',
      accountAvatar: payload.accountAvatar || '',
      accountColor: payload.accountColor || '',
      chatId: payload.chatId,
      title: payload.title || i18n.t('notification.newMessage'),
      body: message.body,
      avatar: payload.avatar || avatarCache.get(payload.avatarUrl) || '',
      thumb: message.thumb,
      time: message.time,
      messages: [message],
      isGroup: !!payload.isGroup,
      unread: 1
    };
    items.push(item);
    while (items.length > MAX_CARDS) {
      const dropped = items.shift();
      clearTimeout(timers.get(dropped.id));
      timers.delete(dropped.id);
    }
    scheduleDismiss(item.id);
  }

  try {
    const w = ensureWindow();
    if (rendererFailed || w.isDestroyed()) return false;
    render();
    position();
    w.showInactive();
    fillAvatar(payload.avatarUrl, account, payload.chatId);
    return true;
  } catch (err) {
    // Se a janela auxiliar falhar, o chamador mostra o toast nativo em vez de
    // considerar a notificacao entregue e deixa-la desaparecer em silencio.
    console.warn('[quickreply] exibicao falhou:', err.message);
    return false;
  }
}

/** Card ja na tela sem foto: busca e atualiza quando chegar (nao atrasa o aviso). */
function fillAvatar(url, accountId, chatId) {
  if (!url) return;
  const item = items.find((i) => i.chatId === chatId && i.accountId === accountId);
  if (!item || item.avatar) return;
  resolveAvatar(url).then((data) => {
    const again = items.find((i) => i.id === item.id);
    if (!data || !again || again.avatar) return;
    again.avatar = data;
    render();
  });
}

function render() {
  if (!win || win.isDestroyed()) return;
  const send = () => win.webContents.send('quick:render', { items });
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send);
  else send();
}

/**
 * Motivos que seguram um card aberto: digitando, foco no campo, mouse em cima.
 * Enquanto houver qualquer um, nenhum temporizador e armado — nem o do proprio
 * card, nem o disparado por uma mensagem nova chegando na mesma conversa.
 */
const holds = new Map(); // id -> Set(motivos)

function hold(id, reason, on) {
  if (!id) return;
  const reasons = holds.get(id) || new Set();
  if (on) reasons.add(reason); else reasons.delete(reason);
  if (reasons.size) {
    holds.set(id, reasons);
    clearTimeout(timers.get(id));
    timers.delete(id);
  } else {
    holds.delete(id);
    scheduleDismiss(id);
  }
}

function isHeld(id) {
  const reasons = holds.get(id);
  return !!(reasons && reasons.size);
}

function scheduleDismiss(id, ms) {
  if (!id || isHeld(id)) return;
  clearTimeout(timers.get(id));
  const secs = Number(store.get('settings.quickReplyPopupSeconds', 20)) || 20;
  timers.set(id, setTimeout(() => dismiss(id), ms || secs * 1000));
}

function dismiss(id) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  holds.delete(id);
  items = items.filter((i) => i.id !== id);
  if (!items.length) return hideAll();
  render();
  position();
}

/** O usuario abriu a conversa no app: o card dela some. */
function dismissChat(accountId, chatId) {
  for (const i of items.filter((x) => x.chatId === chatId && x.accountId === accountId)) dismiss(i.id);
}

function hideAll() {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  items = [];
  contentHeight = MIN_HEIGHT;
  if (win && !win.isDestroyed()) { win.webContents.send('quick:render', { items }); win.hide(); }
}

function destroy() {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  if (win && !win.isDestroyed()) win.destroy();
  win = null;
}

module.exports = { init, show, hide: hideAll, dismissChat, destroy };
