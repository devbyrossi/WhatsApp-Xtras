/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Sons de notificacao: presets embutidos + arquivos do usuario, com som
 * proprio por contato. A reproducao acontece na janela shell (que sempre
 * existe), recebendo o audio como data-url para nao esbarrar na CSP.
 */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { t } = require('../shared/i18n');

const ASSETS = path.join(__dirname, '..', '..', 'assets', 'sounds');
const BUILTIN = ['notification', 'popup', 'ping', 'pop', 'chime', 'alert', 'soft'];
const DEFAULT_NOTIFICATION_SOUND = 'builtin:notification';
const DEFAULT_POPUP_SOUND = 'builtin:popup';
const DEFAULT_GROUP_SOUND = 'builtin:pop';
const MIME = { wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac' };
const MAX_BYTES = 6 * 1024 * 1024;

const cache = new Map(); // resolvedPath -> dataUrl
let windows = null;
let store = null;

/** Biblioteca do usuario, dentro dos dados do app. */
function userDir() {
  return path.join(app.getPath('userData'), 'sounds');
}

function init(deps) {
  windows = deps.windows;
  store = deps.store;
  try { migrateLegacyPaths(); } catch (err) { console.warn('[sounds] migracao:', err.message); }
  // Versoes anteriores usavam ping.wav como padrao. Atualizamos apenas esse
  // valor legado; escolhas personalizadas do usuario continuam intactas.
  const settings = store.get('settings');
  if (!settings.soundFile || settings.soundFile === 'builtin:ping') {
    store.patchSettings({ soundFile: DEFAULT_NOTIFICATION_SOUND });
  }
}

function list() {
  const out = BUILTIN.map((n) => ({ id: 'builtin:' + n, label: labelFor(n), builtin: true }));
  try {
    for (const f of fs.readdirSync(userDir()).sort()) {
      const ext = path.extname(f).slice(1).toLowerCase();
      if (!MIME[ext]) continue;
      out.push({ id: 'user:' + f, label: path.basename(f, path.extname(f)), builtin: false });
    }
  } catch (_) { /* pasta ainda nao existe */ }
  return out;
}

function labelFor(n) {
  return ({
    notification: t('sounds.notification'), popup: t('sounds.popup'),
    ping: t('sounds.ping'), pop: t('sounds.pop'), chime: t('sounds.chime'),
    alert: t('sounds.alert'), soft: t('sounds.soft')
  })[n] || n;
}

function safeName(name) {
  return String(name).replace(/[^\w.-]+/g, '_').slice(-64) || 'som';
}

/**
 * Copia o arquivo escolhido para dentro dos dados do app e devolve um id
 * estavel ('user:<arquivo>').
 *
 * Antes guardavamos o caminho de origem: apagar o arquivo baixado (ou mover a
 * pasta) fazia o som desaparecer. Com a copia, o som passa a viver junto das
 * configuracoes e sobrevive a limpeza da pasta de Downloads.
 */
function importFile(srcPath) {
  const ext = path.extname(srcPath).slice(1).toLowerCase();
  if (!MIME[ext]) throw new Error(t('errors.unsupportedFormat', { extension: ext }));
  const st = fs.statSync(srcPath);
  if (st.size > MAX_BYTES) throw new Error(t('errors.fileTooLarge'));

  const dir = userDir();
  fs.mkdirSync(dir, { recursive: true });

  const base = safeName(path.basename(srcPath, path.extname(srcPath)));
  const data = fs.readFileSync(srcPath);

  let file = `${base}.${ext}`;
  let n = 1;
  while (fs.existsSync(path.join(dir, file))) {
    // Mesmo arquivo importado de novo: reaproveita em vez de duplicar
    try {
      if (fs.readFileSync(path.join(dir, file)).equals(data)) {
        return { id: 'user:' + file, label: path.basename(file, path.extname(file)), path: path.join(dir, file) };
      }
    } catch (_) { /* segue para o proximo nome */ }
    file = `${base}-${++n}.${ext}`;
  }

  fs.writeFileSync(path.join(dir, file), data);
  return { id: 'user:' + file, label: base, path: path.join(dir, file) };
}

/**
 * Onde cada som esta sendo usado. Trocar o som de um contato nao apaga a copia
 * anterior — ela continua na biblioteca para poder ser reaproveitada. Isto aqui
 * torna visivel o que ficou sem uso, para a limpeza ser uma escolha e nao uma
 * surpresa (apagar sozinho sumiria com um som recem-importado ainda nao usado).
 */
function usage() {
  const s = store.get('settings');
  const out = {};
  const touch = (id) => (out[id] = out[id] || { chats: 0, isDefault: false, isKeyword: false });
  if (s.soundFile) touch(s.soundFile).isDefault = true;
  if (s.keywordSound) touch(s.keywordSound).isKeyword = true;
  for (const v of Object.values(store.get('contactSounds', {}))) {
    if (!v || v === 'none' || v === 'inherit') continue;
    touch(v).chats++;
  }
  return out;
}

/** Apaga os sons importados que ninguem referencia. Devolve os nomes. */
function pruneUnused() {
  const used = usage();
  const removed = [];
  for (const item of list()) {
    if (item.builtin || used[item.id]) continue;
    const p = path.join(userDir(), safeName(item.id.slice(5)));
    try {
      fs.unlinkSync(p);
      cache.delete(p);
      removed.push(item.label);
    } catch (_) { /* ja sumiu */ }
  }
  return removed;
}

/** Apaga um som importado e limpa quem apontava para ele. */
function removeUser(id) {
  if (!String(id).startsWith('user:')) return false;
  const p = path.join(userDir(), safeName(String(id).slice(5)));
  try { fs.unlinkSync(p); } catch (_) { return false; }
  cache.delete(p);

  const map = store.get('contactSounds', {});
  let changed = false;
  for (const [chatId, v] of Object.entries(map)) {
    if (v === id) { delete map[chatId]; changed = true; }
  }
  if (changed) store.set('contactSounds', map);

  const s = store.get('settings');
  const patch = {};
  if (s.soundFile === id) patch.soundFile = DEFAULT_NOTIFICATION_SOUND;
  if (s.keywordSound === id) patch.keywordSound = 'builtin:alert';
  if (Object.keys(patch).length) store.patchSettings(patch);
  return true;
}

/**
 * Configuracoes antigas guardavam o caminho original. Enquanto o arquivo ainda
 * existir, trazemos para dentro do app; se ja tiver sumido, deixamos como esta
 * (resolve devolve null e o som padrao assume).
 */
function migrateLegacyPaths() {
  const isLegacy = (v) => typeof v === 'string' && v
    && !v.startsWith('builtin:') && !v.startsWith('user:')
    && v !== 'none' && v !== 'inherit';

  const seen = new Map();
  const conv = (v) => {
    if (!isLegacy(v)) return v;
    if (seen.has(v)) return seen.get(v);
    let out = v;
    try { if (fs.existsSync(v)) out = importFile(v).id; } catch (_) { /* mantem */ }
    seen.set(v, out);
    return out;
  };

  const s = store.get('settings');
  const patch = {};
  for (const key of ['soundFile', 'keywordSound']) {
    const nv = conv(s[key]);
    if (nv !== s[key]) patch[key] = nv;
  }
  if (Object.keys(patch).length) store.patchSettings(patch);

  const map = store.get('contactSounds', {});
  let changed = false;
  for (const [chatId, v] of Object.entries(map)) {
    const nv = conv(v);
    if (nv !== v) { map[chatId] = nv; changed = true; }
  }
  if (changed) store.set('contactSounds', map);
  if (seen.size) console.log(`[sounds] ${seen.size} som(ns) importado(s) para a biblioteca do app`);
}

/** Aceita 'builtin:<nome>', 'user:<arquivo>' ou um caminho absoluto (legado). */
function resolve(id) {
  if (!id) return null;
  const s = String(id);
  if (s.startsWith('builtin:')) {
    const name = s.slice(8).replace(/[^\w-]/g, '');
    const p = path.join(ASSETS, name + '.wav');
    return fs.existsSync(p) ? p : null;
  }
  if (s.startsWith('user:')) {
    const p = path.join(userDir(), safeName(s.slice(5)));
    return fs.existsSync(p) ? p : null;
  }
  return fs.existsSync(s) ? s : null;
}

function toDataUrl(file) {
  if (cache.has(file)) return cache.get(file);
  try {
    const st = fs.statSync(file);
    if (st.size > MAX_BYTES) { console.warn('[sounds] arquivo grande demais:', file); return null; }
    const ext = path.extname(file).slice(1).toLowerCase();
    const url = `data:${MIME[ext] || 'audio/wav'};base64,${fs.readFileSync(file).toString('base64')}`;
    if (cache.size > 24) cache.clear();
    cache.set(file, url);
    return url;
  } catch (err) {
    console.warn('[sounds] leitura falhou:', err.message);
    return null;
  }
}

/**
 * Decide qual som tocar para uma notificacao.
 * Prioridade: som do contato > som de palavra-chave > som padrao.
 */
function contactSoundFor(chatIds) {
  const map = store.get('contactSounds', {});
  const ids = Array.isArray(chatIds) ? chatIds : [chatIds];
  for (const chatId of ids.filter(Boolean)) {
    // IDs do WhatsApp podem chegar como LID ou telefone tradicional. Aceita
    // todos os aliases enviados pela pagina e ainda ignora diferencas de caixa.
    const exact = map[chatId];
    const normalized = String(chatId).toLowerCase();
    const key = exact !== undefined ? chatId
      : Object.keys(map).find((id) => String(id).toLowerCase() === normalized);
    const selected = key == null ? undefined : map[key];
    if (selected !== undefined && selected !== 'inherit') return selected;
  }
  return undefined;
}

function soundFor({ chatId, chatIds, keyword, isGroup }) {
  const s = store.get('settings');
  if (keyword && s.keywordSound) return s.keywordSound;
  const selected = contactSoundFor(chatIds || chatId);
  if (selected === 'none') return null;
  if (selected) return selected;
  if (isGroup) return DEFAULT_GROUP_SOUND;
  return s.soundFile || DEFAULT_NOTIFICATION_SOUND;
}

function play({ chatId, chatIds, keyword, isGroup, volume } = {}) {
  const s = store.get('settings');
  if (!s.notificationSound) return false;
  const id = soundFor({ chatId, chatIds, keyword, isGroup });
  if (!id) return false;
  return playId(id, volume != null ? volume : (s.notificationVolume != null ? s.notificationVolume : 0.8));
}

/** Som dedicado ao card de resposta rapida; sons por contato seguem valendo. */
function popupSoundFor({ chatId, chatIds, keyword, isGroup }) {
  const s = store.get('settings');
  if (keyword && s.keywordSound) return s.keywordSound;
  const selected = contactSoundFor(chatIds || chatId);
  if (selected === 'none') return null;
  return selected || (isGroup ? DEFAULT_GROUP_SOUND : DEFAULT_POPUP_SOUND);
}

function playPopup({ chatId, chatIds, keyword, isGroup, volume } = {}) {
  const s = store.get('settings');
  if (!s.notificationSound) return false;
  const id = popupSoundFor({ chatId, chatIds, keyword, isGroup });
  if (!id) return false;
  return playId(id, volume != null ? volume : (s.notificationVolume != null ? s.notificationVolume : 0.8));
}

// Mensagens chegando em varias contas ao mesmo tempo disparavam um som por
// conta, todos sobrepostos. Uma janela curta de silencio mantem o aviso audivel
// sem virar barulho — a previa de som nas preferencias ignora o limite.
const MIN_GAP_MS = 400;
let lastPlayedAt = 0;

function playId(id, volume, force) {
  const file = resolve(id);
  if (!file) return false;
  const now = Date.now();
  if (!force && now - lastPlayedAt < MIN_GAP_MS) return false;
  const url = toDataUrl(file);
  if (!url) return false;
  const win = windows.getMain();
  if (!win || win.isDestroyed()) return false;
  lastPlayedAt = now;
  win.webContents.send('sound:play', { url, volume: volume != null ? volume : 0.8 });
  return true;
}

/** Define/limpa o som de um contato. value: id do som, 'none' ou null. */
function setContactSound(chatId, value) {
  const map = store.get('contactSounds', {});
  if (!value || value === 'inherit') delete map[chatId];
  else map[chatId] = value;
  store.set('contactSounds', map);
  return map;
}

function contactSounds() {
  return store.get('contactSounds', {});
}

module.exports = {
  init, list, resolve, play, playPopup, playId, setContactSound, contactSounds, contactSoundFor, labelFor,
  importFile, removeUser, userDir, usage, pruneUnused, BUILTIN
};
