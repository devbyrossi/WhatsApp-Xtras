/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Banco local de mensagens (NDJSON + arquivos de midia).
 *
 *   userData/msgdb/<accountId>/recent.ndjson   cache rolante de tudo que chegou
 *   userData/msgdb/<accountId>/deleted.ndjson  registro permanente do que foi apagado
 *   userData/msgdb/<accountId>/media/<id>.<ext>
 *
 * Sem dependencia nativa: escrita por append com flush em lote e indice em
 * memoria para resolver o revoke instantaneamente.
 */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const sec = require('./crypto');

const MAX_MEM = 6000;        // mensagens em memoria por conta
const FLUSH_MS = 750;

let baseDir = null;
const accounts = new Map(); // accountId -> { index:Map, tokens:Map, order:[], queue:[], timer, dir }

// Uma chave DOM costuma ser:
//   false_<chatId>_<messageId>[_<authorId>]
// Em grupos, portanto, o ultimo trecho e o AUTOR, nao a mensagem. Mantemos
// todos os candidatos seguros para associar a mesma mensagem entre DOM,
// wa-js, @lid e @c.us sem confundir o participante com o id do balao.
function idTokens(id) {
  const s = String(id || '');
  if (!s) return [];
  const out = new Set([s]);
  const parts = s.split('_').filter(Boolean);
  if (/^(true|false)$/i.test(parts[0] || '') && parts[2]) out.add(parts[2]);
  for (const part of parts) {
    if (!/^(true|false)$/i.test(part) && !part.includes('@') && part.length >= 8) out.add(part);
  }
  return Array.from(out);
}

function indexRecord(c, rec) {
  c.index.set(rec.id, rec);
  for (const token of idTokens(rec.id)) c.tokens.set(token, rec);
}

function findRecord(c, id) {
  if (c.index.has(id)) return c.index.get(id);
  for (const token of idTokens(id)) {
    if (c.tokens.has(token)) return c.tokens.get(token);
  }
  return null;
}

function init() {
  baseDir = path.join(app.getPath('userData'), 'msgdb');
  fs.mkdirSync(baseDir, { recursive: true });
}

/**
 * Linhas de um .ndjson ja decifradas (dado antigo em texto puro passa direto).
 * `.lost` conta as que nao abriram — quem reescreve o arquivo precisa checar,
 * senao uma chave ilegivel viraria perda definitiva dos registros.
 */
function readLines(file) {
  const out = [];
  out.lost = 0;
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch (_) { return out; }
  for (const line of raw.split('\n')) {
    const text = line.trim();
    if (!text) continue;
    const plain = sec.openText(text);
    if (plain == null) out.lost++; else out.push(plain);
  }
  return out;
}

const parseAll = (lines) => lines.map((l) => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);

/** Cifra de uma vez o que ficou em texto puro de versoes anteriores. */
function migrateText(file) {
  if (!sec.enabled() || !fs.existsSync(file)) return;
  try {
    const raw = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
    if (!raw.length || raw.every((l) => sec.isSealedText(l.trim()))) return;
    const lines = readLines(file);
    if (lines.lost) return; // mistura com algo ilegivel: nao mexe
    sec.writeFileAtomic(file, lines.map((l) => sec.sealText(l)).join('\n') + '\n');
  } catch (err) { console.warn('[msgdb] migracao falhou:', err.message); }
}

/** Midias antigas, sem travar o boot: um arquivo por vez. */
async function migrateMedia(dir) {
  if (!sec.enabled()) return;
  let files = [];
  try { files = fs.readdirSync(dir); } catch (_) { return; }
  for (const f of files) {
    try {
      const full = path.join(dir, f);
      const buf = fs.readFileSync(full);
      if (!sec.isSealedBuffer(buf)) sec.writeFileAtomic(full, sec.sealBuffer(buf));
    } catch (_) {}
    await new Promise((r) => setImmediate(r));
  }
}

function ctx(accountId) {
  const id = accountId || 'default';
  if (accounts.has(id)) return accounts.get(id);
  const dir = path.join(baseDir, id);
  fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
  const c = { dir, index: new Map(), tokens: new Map(), order: [], queue: [], timer: null, nextSeq: 1 };
  accounts.set(id, c);
  c.deleted = new Map(); // token -> registro de apagada (evita duplicar/rebaixar)
  sec.init();
  migrateText(path.join(dir, 'recent.ndjson'));
  migrateText(path.join(dir, 'deleted.ndjson'));
  migrateMedia(path.join(dir, 'media'));
  loadRecent(c);
  for (const rec of parseAll(readLines(path.join(dir, 'deleted.ndjson')))) trackDeleted(c, rec);
  return c;
}

function loadRecent(c) {
  const file = path.join(c.dir, 'recent.ndjson');
  if (!fs.existsSync(file)) return;
  try {
    // Le do fim para o comeco e decifra so ate encher a memoria: um arquivo de
    // varios dias nao precisa ser todo aberto para subir o app.
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (let i = lines.length - 1; i >= 0 && c.index.size < MAX_MEM; i--) {
      const raw = lines[i].trim();
      if (!raw) continue;
      try {
        const line = sec.openText(raw);
        if (line == null) continue;
        const rec = JSON.parse(line);
        if (rec && rec.id && !c.index.has(rec.id)) {
          indexRecord(c, rec);
          c.order.unshift(rec.id);
          if (Number(rec.seq) >= c.nextSeq) c.nextSeq = Number(rec.seq) + 1;
        }
      } catch (_) {}
    }
  } catch (err) {
    console.warn('[msgdb] falha ao carregar cache:', err.message);
  }
}

// --------------------------------------------------------------------------- escrita
function append(c, fileName, obj) {
  c.queue.push([fileName, JSON.stringify(obj)]);
  if (c.timer) return;
  c.timer = setTimeout(() => flush(c), FLUSH_MS);
}

function flush(c) {
  clearTimeout(c.timer);
  c.timer = null;
  if (!c.queue.length) return;
  const byFile = new Map();
  for (const [f, line] of c.queue) {
    if (!byFile.has(f)) byFile.set(f, []);
    byFile.get(f).push(line);
  }
  c.queue.length = 0;
  for (const [f, lines] of byFile) {
    try { fs.appendFileSync(path.join(c.dir, f), lines.map((l) => sec.sealText(l)).join('\n') + '\n', 'utf8'); }
    catch (err) { console.warn('[msgdb] append falhou:', err.message); }
  }
}

function flushAll() {
  for (const c of accounts.values()) flush(c);
}

// --------------------------------------------------------------------------- API
/** Registra uma mensagem recebida/enviada. */
function put(accountId, msg) {
  if (!msg || !msg.id) return null;
  const c = ctx(accountId);
  const existing = findRecord(c, msg.id);
  if (existing) return existing;

  const rec = {
    id: msg.id,
    chatId: msg.chatId || '',
    chatName: msg.chatName || '',
    author: msg.author || '',
    authorName: msg.authorName || '',
    fromMe: !!msg.fromMe,
    isGroup: !!msg.isGroup,
    body: msg.body || '',
    type: msg.type || 'chat',
    t: msg.t || Date.now(),
    seq: c.nextSeq++,
    media: null
  };
  indexRecord(c, rec);
  c.order.push(rec.id);
  append(c, 'recent.ndjson', rec);

  while (c.order.length > MAX_MEM) {
    const old = c.order.shift();
    const removed = c.index.get(old);
    c.index.delete(old);
    if (removed) {
      for (const token of idTokens(old)) {
        if (c.tokens.get(token) === removed) c.tokens.delete(token);
      }
    }
  }
  return rec;
}

/** Salva a midia de uma mensagem ja registrada. */
function attachMedia(accountId, msgId, { ext, base64, mimetype, filename }) {
  const c = ctx(accountId);
  const rec = findRecord(c, msgId);
  const safe = String(msgId).replace(/[^\w.-]/g, '_').slice(0, 120);
  const file = path.join(c.dir, 'media', `${safe}.${(ext || 'bin').replace(/[^\w]/g, '')}`);
  try {
    fs.writeFileSync(file, sec.sealBuffer(Buffer.from(base64, 'base64')));
  } catch (err) {
    console.warn('[msgdb] midia falhou:', err.message);
    return null;
  }
  const media = { file, mimetype: mimetype || '', filename: filename || '', size: Buffer.byteLength(base64, 'base64') };
  if (rec) {
    rec.media = media;
    append(c, 'recent.ndjson', rec); // linha mais nova vence na releitura
  }
  return media;
}

const hasContent = (r) => !!(r && (r.body || (r.media && r.media.file)));

function trackDeleted(c, rec) {
  for (const token of idTokens(rec.id)) c.deleted.set(token, rec);
}

function findDeleted(c, id) {
  for (const token of idTokens(id)) if (c.deleted.has(token)) return c.deleted.get(token);
  return null;
}

/**
 * Procura no arquivo quando a mensagem ja saiu do indice em memoria (limite de
 * MAX_MEM por conta). Sem isso, numa conta movimentada, apagar uma mensagem de
 * ha alguns dias perdia o conteudo mesmo ele estando gravado em disco.
 */
function findOnDisk(c, id) {
  flush(c);
  const wanted = new Set(idTokens(id));
  const lines = readLines(path.join(c.dir, 'recent.ndjson'));
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const rec = JSON.parse(lines[i]);
      if (rec && rec.id && idTokens(rec.id).some((t) => wanted.has(t))) return rec; // a linha mais nova tem a midia
    } catch (_) {}
  }
  return null;
}

/** Marca como apagada e move para o registro permanente. */
function markDeleted(accountId, msgId, extra) {
  const c = ctx(accountId);
  const rec = findRecord(c, msgId) || findOnDisk(c, msgId);

  // Tres caminhos (evento, store, varredura) avisam da mesma exclusao. Se ja ha
  // registro, nao duplica nem troca um com conteudo por outro vazio.
  const prev = findDeleted(c, msgId);
  if (prev && (hasContent(prev) || !hasContent(rec))) return prev;

  const out = Object.assign(
    {
      id: msgId,
      chatId: '',
      chatName: '',
      author: '',
      authorName: '',
      body: '',
      type: 'chat',
      t: Date.now(),
      seq: 0,
      media: null
    },
    extra || {},
    // Os dados capturados antes da exclusao sao a fonte mais confiavel para
    // conversa, autor, horario e tipo. O evento apenas completa o que faltar.
    rec || {},
    { deletedAt: Date.now(), recovered: !!rec }
  );
  append(c, 'deleted.ndjson', out);
  flush(c);
  trackDeleted(c, out);
  return out;
}

/**
 * Busca uma mensagem por id: primeiro no cache em memoria, depois no registro
 * permanente de apagadas (util quando o app reiniciou desde a exclusao).
 */
function get(accountId, msgId) {
  const c = ctx(accountId);
  const hit = findRecord(c, msgId);
  const shape = (r) => ({
    id: r.id, chatId: r.chatId, chatName: r.chatName,
    author: r.author, authorName: r.authorName, isGroup: !!r.isGroup,
    fromMe: typeof r.fromMe === 'boolean' ? r.fromMe : null,
    body: r.body || '', type: r.type || 'chat', t: r.t || 0, seq: Number(r.seq) || 0,
    deletedAt: r.deletedAt || 0, recovered: !!r.recovered,
    hasMedia: !!(r.media && r.media.file && fs.existsSync(r.media.file)),
    mimetype: (r.media && r.media.mimetype) || '',
    filename: (r.media && r.media.filename) || ''
  });
  if (hit) return shape(hit);
  const onDisk = findOnDisk(c, msgId);
  if (onDisk) return shape(onDisk);

  const file = path.join(c.dir, 'deleted.ndjson');
  if (!fs.existsSync(file)) return null;
  try {
    const lines = readLines(file);
    for (let i = lines.length - 1; i >= 0; i--) {
      const rec = JSON.parse(lines[i]);
      if (rec) {
        const wanted = new Set(idTokens(msgId));
        if (idTokens(rec.id).some((token) => wanted.has(token))) return shape(rec);
      }
    }
  } catch (_) {}
  return null;
}

/** Lista mensagens apagadas, mais recentes primeiro. */
function listDeleted(accountId, opts) {
  const o = opts || {};
  const c = ctx(accountId);
  const file = path.join(c.dir, 'deleted.ndjson');
  if (!fs.existsSync(file)) return { items: [], total: 0 };
  flush(c);

  const seen = new Set();
  const all = [];
  const lines = readLines(file);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line) continue;
    let rec;
    try { rec = JSON.parse(line); } catch (_) { continue; }
    if (!rec || seen.has(rec.id)) continue;
    seen.add(rec.id);
    // Status ("recados") nao tem conversa para abrir e expiram em 24h. O
    // gravador ja nao guarda novos; este filtro esconde os que ficaram no
    // arquivo de versoes anteriores.
    if (!rec.chatId || String(rec.chatId).includes('status@broadcast')) continue;
    if (o.chatId && rec.chatId !== o.chatId) continue;
    if (o.query) {
      const q = String(o.query).toLowerCase();
      const hay = `${rec.body} ${rec.chatName} ${rec.authorName}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    all.push(rec);
  }

  const offset = o.offset || 0;
  const limit = o.limit || 100;
  return {
    total: all.length,
    items: all.slice(offset, offset + limit).map((r) => ({
      id: r.id,
      chatId: r.chatId,
      chatName: r.chatName,
      author: r.author,
      authorName: r.authorName,
      isGroup: !!r.isGroup,
      fromMe: typeof r.fromMe === 'boolean' ? r.fromMe : null,
      body: r.body,
      type: r.type,
      t: r.t,
      seq: Number(r.seq) || 0,
      deletedAt: r.deletedAt,
      recovered: r.recovered,
      hasMedia: !!(r.media && r.media.file && fs.existsSync(r.media.file)),
      mimetype: (r.media && r.media.mimetype) || '',
      filename: (r.media && r.media.filename) || ''
    }))
  };
}

/** Devolve a midia como data-url para exibir no painel. */
function getMedia(accountId, msgId) {
  const c = ctx(accountId);
  const file = path.join(c.dir, 'deleted.ndjson');
  if (!fs.existsSync(file)) return null;
  const lines = readLines(file);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const rec = JSON.parse(lines[i]);
      if (rec.id !== msgId) continue;
      if (!rec.media || !rec.media.file || !fs.existsSync(rec.media.file)) return null;
      const buffer = sec.openBuffer(fs.readFileSync(rec.media.file));
      if (!buffer) return null;
      // `buffer` e o conteudo ja decifrado: o arquivo em disco nao serve a quem exporta
      return { dataUrl: `data:${rec.media.mimetype || 'application/octet-stream'};base64,${buffer.toString('base64')}`, buffer, path: rec.media.file, mimetype: rec.media.mimetype };
    } catch (_) {}
  }
  return null;
}

/** Remove entradas antigas do cache e midias orfas. */
function prune({ recentDays = 7, deletedDays = 90 } = {}) {
  const now = Date.now();
  for (const [, c] of accounts) {
    flush(c);
    pruneFile(path.join(c.dir, 'recent.ndjson'), now - recentDays * 86400000);
    // zero significa guardar ate o usuario usar "Limpar historico".
    const deletedFile = path.join(c.dir, 'deleted.ndjson');
    const keep = Number(deletedDays) > 0
      ? pruneFile(deletedFile, now - deletedDays * 86400000)
      : readLatest(deletedFile);
    // Apaga midias que nao pertencem mais a nenhum registro guardado
    try {
      const used = new Set(keep.map((r) => r.media && r.media.file).filter(Boolean));
      const mediaDir = path.join(c.dir, 'media');
      for (const f of fs.readdirSync(mediaDir)) {
        const full = path.join(mediaDir, f);
        if (!used.has(full)) {
          const st = fs.statSync(full);
          if (now - st.mtimeMs > recentDays * 86400000) fs.unlinkSync(full);
        }
      }
    } catch (_) {}
  }
}

function readLatest(file) {
  if (!fs.existsSync(file)) return [];
  try {
    const latest = new Map();
    for (const line of readLines(file)) {
      const rec = JSON.parse(line);
      if (rec && rec.id) latest.set(rec.id, rec);
    }
    return Array.from(latest.values());
  } catch (_) { return []; }
}

function pruneFile(file, cutoff) {
  if (!fs.existsSync(file)) return [];
  try {
    const kept = [];
    const seen = new Set();
    const lines = readLines(file);
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const rec = JSON.parse(lines[i]);
        if (seen.has(rec.id)) continue;
        seen.add(rec.id);
        if ((rec.deletedAt || rec.t || 0) >= cutoff) kept.unshift(rec);
      } catch (_) {}
    }
    // Linha que nao abriu seria descartada pela reescrita: nesse caso nao toca no arquivo
    if (lines.lost) return kept;
    sec.writeFileAtomic(file, kept.map((r) => sec.sealText(JSON.stringify(r))).join('\n') + (kept.length ? '\n' : ''));
    return kept;
  } catch (err) {
    console.warn('[msgdb] prune falhou:', err.message);
    return [];
  }
}

function clear(accountId) {
  const c = ctx(accountId);
  flush(c);
  c.index.clear();
  c.tokens.clear();
  c.deleted.clear();
  c.order.length = 0;
  for (const f of ['recent.ndjson', 'deleted.ndjson']) {
    try { fs.unlinkSync(path.join(c.dir, f)); } catch (_) {}
  }
  try {
    const md = path.join(c.dir, 'media');
    for (const f of fs.readdirSync(md)) fs.unlinkSync(path.join(md, f));
  } catch (_) {}
  return true;
}

function stats(accountId) {
  const c = ctx(accountId);
  flush(c);
  const size = (f) => { try { return fs.statSync(path.join(c.dir, f)).size; } catch (_) { return 0; } };
  let mediaBytes = 0, mediaCount = 0;
  try {
    const md = path.join(c.dir, 'media');
    for (const f of fs.readdirSync(md)) { mediaBytes += fs.statSync(path.join(md, f)).size; mediaCount++; }
  } catch (_) {}
  const del = listDeleted(accountId, { limit: 1 });
  return {
    cached: c.index.size,
    deleted: del.total,
    mediaCount,
    bytes: size('recent.ndjson') + size('deleted.ndjson') + mediaBytes,
    dir: c.dir
  };
}

/**
 * Contagem do dia para a dashboard. Usa o indice em memoria: e o recorte
 * recente das mensagens, exatamente o periodo que interessa aqui.
 */
function summary(accountId, since, days) {
  const c = ctx(accountId);
  const from = Number(since) || 0;
  const span = Math.max(1, Math.min(31, Number(days) || 7));
  // Baldes de um dia, do mais antigo para o mais novo, alinhados a meia-noite
  const start = new Date(from);
  start.setDate(start.getDate() - (span - 1));
  const first = start.getTime();
  const buckets = [];
  for (let i = 0; i < span; i++) {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    buckets.push({ at: d.getTime(), received: 0, sent: 0 });
  }

  let received = 0;
  let sent = 0;
  for (const rec of c.index.values()) {
    if (!rec) continue;
    const t = rec.t || 0;
    if (t >= from) { if (rec.fromMe) sent++; else received++; }
    if (t < first) continue;
    let slot = span - 1;
    while (slot > 0 && t < buckets[slot].at) slot--;
    if (rec.fromMe) buckets[slot].sent++; else buckets[slot].received++;
  }
  return { received, sent, cached: c.index.size, days: buckets };
}

/**
 * Relatorio por conversa a partir do historico local. O calculo fica aqui e nao
 * na pagina para nao transportar milhares de registros pelo IPC — volta so o
 * resumo ja pronto.
 *
 * Tempo de resposta: uma mensagem recebida abre a espera; a primeira enviada
 * depois dela fecha. Mensagens seguidas do mesmo lado nao reiniciam a contagem,
 * senao uma rajada de mensagens inflaria a media.
 */
function report(accountId, opts) {
  const o = opts || {};
  const since = Number(o.since) || 0;
  const c = ctx(accountId);
  flush(c);

  // Status ("recados") e canais nao sao conversa: nao da para responder, e
  // todos os status caem no mesmo id, virando uma "conversa" fantasma com o
  // nome de quem postou por ultimo. Ficam de fora do relatorio mesmo que ainda
  // existam registros antigos no banco.
  const isChat = (r) => {
    const id = String((r && r.chatId) || '');
    return id && !id.includes('status@broadcast') && !id.endsWith('@newsletter');
  };
  const byChat = new Map();
  const source = Array.from(c.index.values()).filter(isChat);
  const all = source
    .filter((r) => r && (r.t || 0) >= since)
    .sort((a, b) => (a.t || 0) - (b.t || 0));

  // Recortes agregados: tipo de midia, hora do dia e volume por dia
  const byType = {};
  // Cada balde e uma hora do dia, separando o que chegou do que saiu: o pico de
  // recebidas e o numero que interessa para saber quando a demanda aparece.
  const byHour = Array.from({ length: 24 }, (_, h) => ({ h, received: 0, sent: 0 }));
  const byDay = new Map();
  for (const rec of all) {
    const type = rec.type || 'chat';
    byType[type] = (byType[type] || 0) + 1;
    const d = new Date(rec.t || 0);
    if (rec.fromMe) byHour[d.getHours()].sent++; else byHour[d.getHours()].received++;
    const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (!byDay.has(key)) byDay.set(key, { at: key, received: 0, sent: 0 });
    const day = byDay.get(key);
    if (rec.fromMe) day.sent++; else day.received++;
  }

  for (const rec of all) {
    const id = rec.chatId || '';
    if (!id) continue;
    if (!byChat.has(id)) {
      byChat.set(id, {
        chatId: id, chatName: rec.chatName || '', isGroup: !!rec.isGroup,
        received: 0, sent: 0, firstAt: rec.t, lastAt: rec.t,
        mine: [], theirs: [], waitingSince: null, sentSince: null
      });
    }
    const chat = byChat.get(id);
    if (rec.chatName) chat.chatName = rec.chatName;
    chat.lastAt = rec.t;

    if (rec.fromMe) {
      chat.sent++;
      if (chat.waitingSince != null) { chat.mine.push(rec.t - chat.waitingSince); chat.waitingSince = null; }
      if (chat.sentSince == null) chat.sentSince = rec.t;
    } else {
      chat.received++;
      if (chat.sentSince != null) { chat.theirs.push(rec.t - chat.sentSince); chat.sentSince = null; }
      if (chat.waitingSince == null) chat.waitingSince = rec.t;
    }
  }

  const stat = (list) => {
    if (!list.length) return { count: 0, avg: 0, median: 0, worst: 0 };
    const sorted = list.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return {
      count: sorted.length,
      avg: Math.round(sorted.reduce((s, v) => s + v, 0) / sorted.length),
      median: sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2),
      worst: sorted[sorted.length - 1]
    };
  };

  const chats = Array.from(byChat.values())
    .map((chat) => ({
      chatId: chat.chatId,
      chatName: chat.chatName || chat.chatId.split('@')[0],
      isGroup: chat.isGroup,
      received: chat.received,
      sent: chat.sent,
      total: chat.received + chat.sent,
      firstAt: chat.firstAt,
      lastAt: chat.lastAt,
      pending: chat.waitingSince != null,   // recebida sem resposta ate agora
      pendingSince: chat.waitingSince,      // desde quando ela espera
      myReply: stat(chat.mine),             // quanto EU demoro para responder
      theirReply: stat(chat.theirs),        // quanto ELES demoram
      replyTimes: chat.mine
    }))
    .sort((a, b) => b.total - a.total);

  const totals = chats.reduce((acc, chat) => {
    acc.received += chat.received;
    acc.sent += chat.sent;
    acc.replies += chat.myReply.count;
    acc.replyMs += chat.myReply.avg * chat.myReply.count;
    if (chat.pending) acc.pending++;
    if (chat.isGroup) acc.groups++; else acc.contacts++;
    return acc;
  }, { chats: chats.length, received: 0, sent: 0, replies: 0, replyMs: 0, pending: 0, groups: 0, contacts: 0 });
  totals.avgReply = totals.replies ? Math.round(totals.replyMs / totals.replies) : 0;
  delete totals.replyMs;

  // Distribuicao das minhas respostas: uma media esconde se sao muitas rapidas
  // com algumas terriveis, que e justamente o que interessa acompanhar.
  const LIMITS = [5 * 60000, 30 * 60000, 2 * 3600000, 24 * 3600000];
  const buckets = [0, 0, 0, 0, 0];
  const allReplies = [];
  for (const chat of chats) {
    for (const ms of chat.replyTimes) {
      allReplies.push(ms);
      const idx = LIMITS.findIndex((limit) => ms < limit);
      buckets[idx === -1 ? LIMITS.length : idx]++;
    }
    delete chat.replyTimes;
  }
  const sortedReplies = allReplies.sort((a, b) => a - b);
  const overall = {
    count: sortedReplies.length,
    avg: sortedReplies.length
      ? Math.round(sortedReplies.reduce((s, v) => s + v, 0) / sortedReplies.length) : 0,
    median: sortedReplies.length ? sortedReplies[Math.floor(sortedReplies.length / 2)] : 0,
    worst: sortedReplies.length ? sortedReplies[sortedReplies.length - 1] : 0,
    fastestChat: chats.filter((x) => x.myReply.count).sort((a, b) => a.myReply.median - b.myReply.median)[0] || null,
    slowestChat: chats.filter((x) => x.myReply.count).sort((a, b) => b.myReply.median - a.myReply.median)[0] || null,
    buckets
  };

  // Periodo anterior de mesmo tamanho, para dizer se melhorou ou piorou
  let previous = null;
  if (since) {
    const span = Date.now() - since;
    const prevFrom = since - span;
    let received = 0, sent = 0;
    for (const rec of source) {
      const t = rec.t || 0;
      if (t < prevFrom || t >= since) continue;
      if (rec.fromMe) sent++; else received++;
    }
    previous = { received, sent };
  }

  const days = Array.from(byDay.values()).sort((a, b) => a.at - b.at);
  const busiestDay = days.slice().sort((a, b) => (b.received + b.sent) - (a.received + a.sent))[0] || null;
  const peakReceived = byHour.slice().sort((a, b) => b.received - a.received)[0] || { h: 0, received: 0 };
  const peakSent = byHour.slice().sort((a, b) => b.sent - a.sent)[0] || { h: 0, sent: 0 };
  const busiestReceivedDay = days.slice().sort((a, b) => b.received - a.received)[0] || null;
  const peakHour = peakReceived.h;

  // Apagadas do periodo entram no mesmo relatorio
  const deleted = listDeleted(accountId, { limit: 5000 }).items
    .filter((m) => (m.deletedAt || m.t || 0) >= since);

  return {
    since,
    generatedAt: Date.now(),
    totals,
    chats,
    replies: overall,
    previous,
    days,
    byHour,
    byType,
    busiestDay,
    busiestReceivedDay,
    peakHour,
    peakReceived,
    peakSent,
    deleted: {
      total: deleted.length,
      recent: deleted.slice(0, 20).map((m) => ({
        chatName: m.chatName, chatId: m.chatId, authorName: m.authorName,
        body: m.body, type: m.type, deletedAt: m.deletedAt, t: m.t
      }))
    }
  };
}

module.exports = { init, put, get, attachMedia, markDeleted, listDeleted, getMedia, prune, clear, stats, summary, report, flushAll };
