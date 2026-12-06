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
const sec = require('./crypto');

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
    // Contas fora da tela gastam menos CPU (timers do WhatsApp estrangulados)
    throttleInactiveAccounts: true,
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

/**
 * Dados pessoais: contas (telefone/foto), agendamentos, notas, etiquetas por
 * conversa, sons por contato (a chave e o numero) e historico de envios. Vao
 * cifrados no arquivo. O restante (tema, idioma...) fica legivel porque algumas
 * preferencias precisam ser lidas antes do `ready`, quando o cofre do sistema
 * ainda nao abre — por isso a decifragem e um passo a parte (`unlock`).
 */
const SENSITIVE = ['accounts', 'scheduled', 'notes', 'chatLabels', 'bulkHistory', 'contactSounds', 'pinned'];

class Store {
  constructor(file) {
    this.file = file;
    this._sealed = {};  // chave -> bloco cifrado ainda nao aberto
    this.data = this._load();
    this._timer = null;
  }

  /**
   * JSON do disco, ou null se nao existe/esta ilegivel. Um arquivo do app que
   * existe mas nao abre e guardado ao lado (nao sobrescrito) para nao perder
   * o que ainda der para recuperar.
   */
  _read(file) {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
    try { return JSON.parse(raw); } catch (err) {
      console.error('[store] arquivo corrompido:', path.basename(file), err.message);
      if (raw.trim() && file === this.file) {
        try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch (_) {}
      }
      return null;
    }
  }

  _load() {
    try {
      let parsed = this._read(this.file);
      if (!parsed) {
        // Queda de energia no meio da gravacao: volta para a ultima versao boa
        parsed = this._read(this.file + '.bak');
        if (parsed) console.warn('[store] configuracoes restauradas do backup');
      }
      if (!parsed) return clone(DEFAULTS);
      // Existing installations already contain user-owned account/reply text;
      // never replace it with localized seed content during an upgrade.
      if (parsed.localeInitialized === undefined) parsed.localeInitialized = true;
      this._takeSealed(parsed);
      return migrate(deepMerge(clone(DEFAULTS), parsed));
    } catch (_) {
      return clone(DEFAULTS);
    }
  }

  /** Separa os blocos cifrados do resto; ate o unlock valem os padroes. */
  _takeSealed(parsed) {
    for (const k of SENSITIVE) {
      if (parsed[k] && typeof parsed[k] === 'object' && typeof parsed[k].$enc === 'string') {
        this._sealed[k] = parsed[k].$enc;
        delete parsed[k];
      }
    }
    const pin = parsed.settings && parsed.settings.lockPin;
    if (typeof pin === 'string' && sec.isSealedText(pin)) {
      this._sealed.lockPin = pin;
      parsed.settings.lockPin = '';
    }
  }

  /**
   * Abre os dados cifrados. Chamar uma vez, logo no `ready`. Sem cofre do
   * sistema nada e cifrado (e o que ja estava cifrado continua intocado).
   */
  unlock() {
    sec.init();
    for (const k of Object.keys(this._sealed)) {
      const plain = sec.openText(this._sealed[k]);
      if (plain == null) continue; // chave ilegivel: preserva o bloco como esta
      try {
        if (k === 'lockPin') this.data.settings.lockPin = plain;
        else this.data[k] = JSON.parse(plain);
        delete this._sealed[k];
      } catch (_) {}
    }
    this.save(); // dados antigos em texto puro passam a ser gravados cifrados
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
    // Marcos que nao podem se perder numa queda de energia gravam na hora
    if (partial && 'onboardingSeen' in partial) this.saveNow(); else this.save();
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
      sec.writeFileAtomic(this.file, JSON.stringify(this._serialize(), null, 2));
      // Copia da ultima versao que sabemos estar integra (acabou de ser gravada)
      try { fs.copyFileSync(this.file, this.file + '.bak'); } catch (_) {}
    } catch (err) {
      console.error('[store] falha ao salvar:', err.message);
    }
  }

  /** O que vai para o disco: sensivel cifrado; o que nao abriu volta como estava. */
  _serialize() {
    const out = Object.assign({}, this.data, { settings: Object.assign({}, this.data.settings) });
    for (const k of SENSITIVE) {
      if (this._sealed[k]) out[k] = { $enc: this._sealed[k] };
      else if (sec.enabled()) out[k] = { $enc: sec.sealText(JSON.stringify(this.data[k])) };
    }
    if (this._sealed.lockPin) out.settings.lockPin = this._sealed.lockPin;
    else if (sec.enabled() && out.settings.lockPin) out.settings.lockPin = sec.sealText(String(out.settings.lockPin));
    return out;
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
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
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
