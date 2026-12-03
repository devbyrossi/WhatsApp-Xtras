/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Store JSON simples, sem dependencias, com escrita atomica e debounce.
 * Usado para settings, contas, agendamentos, respostas rapidas e labels.
 */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  localeInitialized: false,
  settings: {
    // Janela / app
    startMinimized: false,
    minimizeToTray: true,
    closeToTray: true,
    autoLaunch: false,
    alwaysOnTop: false,
    hardwareAcceleration: true,
    // `system` follows the operating system; any installed BCP 47 catalog can
    // be selected manually. Manual selection also controls WhatsApp Web.
    language: 'system',
    // O wa-js faz patch nos modulos internos do WhatsApp (inclusive os de
    // envio). Se uma atualizacao do WhatsApp Web quebrar essa compatibilidade,
    // desligue aqui: o app perde os recursos avancados mas volta a enviar.
    disableWaJs: false,

    // Aparencia
    theme: 'system', // system | light | dark | oled | custom
    accentColor: '#25D366',
    customCss: '',
    wallpaper: '', // data-url ou caminho
    wallpaperOpacity: 0.4,
    zoomFactor: 1,
    fontFamily: '',
    fontScale: 1,
    compactMode: false,
    hideAdsAndBanners: true,
    roundedBubbles: true,
    // Exibe a apresentacao guiada somente na primeira utilizacao.
    onboardingSeen: false,

    // Privacidade
    // Cada flag borra imediatamente quando ligada.
    blurChatList: false,
    blurMessages: false,
    blurAvatars: false,
    // Opcional: borra tudo automaticamente quando a janela perde o foco.
    blurWhenUnfocused: false,
    hideChatNames: false,
    hidePreviewInNotifications: false,
    lockEnabled: false,
    lockPin: '',
    lockAfterMinutes: 5,
    antiRevoke: true, // guarda mensagens apagadas
    ghostRead: false, // ve mensagens sem enviar a confirmacao de leitura (sem o duplo check azul)
    // Marca que fomos NOS que desligamos a confirmacao de leitura na conta.
    // Precisa ser persistido: se vivesse so na memoria da pagina, um reload
    // apagaria a marca e a conta ficaria presa em 'none' para sempre.
    ghostReadOwned: false,
    blockReadReceiptsHint: false,

    // Notificacoes
    notificationsEnabled: true,
    notificationSound: true,
    soundFile: 'builtin:notification',
    keywordSound: 'builtin:alert',
    notificationVolume: 0.8,
    muteAll: false,
    keywordAlerts: [],
    dndUntil: 0,

    // Janela de resposta rapida no canto da tela
    quickReplyPopup: true,
    quickReplyPopupSeconds: 20,

    // Historico de mensagens (para recuperar apagadas)
    storeMessages: true,
    storeMedia: true,
    mediaMaxMB: 8,
    keepRecentDays: 7,
    keepDeletedDays: 0, // 0 = ate limpar manualmente

    // Links
    externalBrowser: 'default', // default | chrome

    // Produtividade
    quickRepliesEnabled: true,
    quickReplyTrigger: '/',
    // Ordem e quais blocos aparecem na dashboard; vazio = layout padrao
    dashboardWidgets: [],
    spellcheck: true,
    spellcheckLanguages: [],
    enterToSend: true,
    confirmBeforeSendBulk: true,

    // Envio em massa / agendamento
    bulkMinDelayMs: 4000,
    bulkMaxDelayMs: 9000,
    bulkPauseEvery: 25,
    bulkPauseSeconds: 60,
    schedulerEnabled: true,
    schedulerGraceHours: 24,
    schedulerNotify: true,

    // Auto resposta
    autoReplyEnabled: false,
    autoReplyOnlyWhenAway: true,
    autoReplyCooldownMin: 60,
    autoReplyRules: []
  },

  accounts: [
    { id: 'default', name: 'Account 1', color: '#25D366', badge: 0, muted: false }
  ],
  activeAccount: 'default',

  quickReplies: [
    { id: 'qr1', shortcut: 'hi', title: 'Greeting', text: 'Hello! How are you? How can I help?' },
    { id: 'qr2', shortcut: 'thx', title: 'Thanks', text: 'Thanks for contacting us! Feel free to ask if you need anything else.' },
    { id: 'qr3', shortcut: 'hours', title: 'Business hours', text: 'Our business hours are Monday through Friday, 9 AM to 6 PM.' }
  ],

  scheduled: [], // {id, accountId, chatId, chatName, text, media, runAt, repeat, status, createdAt, lastError}
  labels: [],    // {id, name, color}
  chatLabels: {},// { [chatId]: [labelId] }
  pinned: [],    // chatIds fixados extra
  notes: {},     // { [chatId]: 'anotacao privada' }
  contactSounds: {}, // { [chatId]: 'builtin:pop' | caminho | 'none' }
  bulkHistory: []
};

class Store {
  constructor(file) {
    this.file = file;
    this.data = this._load();
    this._timer = null;
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      // Existing installations already contain user-owned account/reply text;
      // never replace it with localized seed content during an upgrade.
      if (parsed.localeInitialized === undefined) parsed.localeInitialized = true;
      return migrate(deepMerge(clone(DEFAULTS), parsed));
    } catch (_) {
      return clone(DEFAULTS);
    }
  }

  get(keyPath, fallback) {
    const parts = String(keyPath).split('.');
    let cur = this.data;
    for (const p of parts) {
      if (cur == null || typeof cur !== 'object') return fallback;
      cur = cur[p];
    }
    return cur === undefined ? fallback : cur;
  }

  set(keyPath, value) {
    const parts = String(keyPath).split('.');
    let cur = this.data;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
    this.save();
    return value;
  }

  patchSettings(partial) {
    Object.assign(this.data.settings, partial || {});
    this.save();
    return this.data.settings;
  }

  all() {
    return this.data;
  }

  reset() {
    this.data = localizedDefaults();
    this.saveNow();
  }

  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.saveNow(), 250);
  }

  saveNow() {
    clearTimeout(this._timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('[store] falha ao salvar:', err.message);
    }
  }

  exportTo(dest) {
    fs.writeFileSync(dest, JSON.stringify(this.data, null, 2), 'utf8');
    return dest;
  }

  importFrom(src) {
    const parsed = JSON.parse(fs.readFileSync(src, 'utf8'));
    if (parsed.localeInitialized === undefined) parsed.localeInitialized = true;
    this.data = deepMerge(clone(DEFAULTS), parsed);
    this.saveNow();
    return this.data;
  }
}

/**
 * Ajustes pontuais em configuracoes ja salvas.
 * `blurOnBlurOnly` (antigo) significava "so borre sem foco" e vinha ligado;
 * `blurWhenUnfocused` (novo) e um extra opcional e nasce desligado. Sem isso o
 * valor antigo continuaria borrando a tela toda vez que a janela perde o foco.
 */
function migrate(data) {
  const s = data.settings || {};
  if (!s.language) s.language = 'system';
  if ('blurOnBlurOnly' in s) {
    delete s.blurOnBlurOnly;
    s.blurWhenUnfocused = false;
  }
  // A primeira versao apagava o arquivo automaticamente depois de 90 dias.
  // O anti-revoke agora e permanente e so e limpo por acao do usuario.
  if (!data.deletedHistoryForeverV1) {
    s.keepDeletedDays = 0;
    data.deletedHistoryForeverV1 = true;
  }
  return data;
}

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

function localizedDefaults() {
  const data = clone(DEFAULTS);
  try {
    const i18n = require('../shared/i18n');
    data.accounts[0].name = i18n.t('defaults.accountName');
    data.quickReplies = [
      { id: 'qr1', shortcut: i18n.t('defaults.greetingShortcut'), title: i18n.t('defaults.greetingTitle'), text: i18n.t('defaults.greetingText') },
      { id: 'qr2', shortcut: i18n.t('defaults.thanksShortcut'), title: i18n.t('defaults.thanksTitle'), text: i18n.t('defaults.thanksText') },
      { id: 'qr3', shortcut: i18n.t('defaults.hoursShortcut'), title: i18n.t('defaults.hoursTitle'), text: i18n.t('defaults.hoursText') }
    ];
    data.settings.spellcheckLanguages = i18n.t('defaults.spellcheckLanguages');
    data.localeInitialized = true;
  } catch (_) {}
  return data;
}

function deepMerge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      deepMerge(base[k], v);
    } else {
      base[k] = v;
    }
  }
  return base;
}

/**
 * Rede de seguranca alem da migracao de pasta em index.js: se por algum motivo
 * so o arquivo velho existir na pasta atual (ex.: pasta apontada manualmente,
 * ou a migracao de userData ter sido pulada), promove o conteudo antigo em vez
 * de comecar do zero.
 */
function resolveStoreFile() {
  const dir = app.getPath('userData');
  const current = path.join(dir, 'whatsapp-xtra.json');
  const legacy = path.join(dir, 'whatsapp-plus.json');
  if (!fs.existsSync(current) && fs.existsSync(legacy)) {
    try { fs.copyFileSync(legacy, current); } catch (_) {}
  }
  return current;
}

let instance = null;
function getStore() {
  if (!instance) {
    instance = new Store(resolveStoreFile());
  }
  return instance;
}

module.exports = { getStore, DEFAULTS };
