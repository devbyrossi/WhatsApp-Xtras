/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Agendador persistente.
 *
 * Garantias:
 *  - so despacha para uma conta que ja avisou estar pronta (WPP carregado e logado);
 *  - job travado em "sending" volta para a fila depois de SENDING_TIMEOUT;
 *  - resultado duplicado e ignorado (a chave dispatchId muda a cada despacho);
 *  - job vencido enquanto o app estava fechado e reenviado se estiver dentro da
 *    janela de tolerancia; fora dela vira "missed" em vez de disparar atrasado;
 *  - falha faz backoff progressivo ate MAX_ATTEMPTS.
 */
const { Notification } = require('electron');
const { t } = require('../shared/i18n');

const TICK_MS = 10000;
const SENDING_TIMEOUT = 3 * 60000;
const MAX_ATTEMPTS = 4;
const BACKOFF = [60000, 180000, 600000]; // 1min, 3min, 10min

let store = null;
let windows = null;
let timer = null;
const dispatched = new Map(); // dispatchId -> jobId

function start(deps) {
  store = deps.store;
  windows = deps.windows;
  clearInterval(timer);
  recoverStuck();
  timer = setInterval(tick, TICK_MS);
  setTimeout(tick, 4000);
}

function stop() { clearInterval(timer); }

function list() { return store.get('scheduled', []); }
function save(jobs) { store.set('scheduled', jobs); notifyShell(); }

// --------------------------------------------------------------------------- CRUD
function add(job) {
  const jobs = list();
  const item = {
    id: 'job' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    accountId: job.accountId || store.get('activeAccount'),
    chatId: job.chatId,
    chatName: job.chatName || job.chatId,
    text: job.text || '',
    media: job.media || null,          // { dataUrl, filename, mimetype }
    runAt: Number(job.runAt),
    repeat: job.repeat || 'none',
    sendLate: job.sendLate !== false,  // reenviar quando o app abrir atrasado
    status: 'pending',
    attempts: 0,
    createdAt: Date.now(),
    dispatchId: null,
    dispatchedAt: 0,
    sentAt: null,
    lastError: null
  };
  jobs.push(item);
  save(jobs);
  return item;
}

function update(id, patch) {
  const jobs = list();
  const j = jobs.find((x) => x.id === id);
  if (!j) return null;
  Object.assign(j, patch);
  if (patch.status === 'pending') { j.dispatchId = null; j.dispatchedAt = 0; }
  save(jobs);
  return j;
}

function remove(id) {
  save(list().filter((j) => j.id !== id));
  return true;
}

// --------------------------------------------------------------------------- ciclo
/** Na inicializacao, devolve para a fila o que ficou preso em "sending". */
function recoverStuck() {
  const jobs = list();
  let changed = false;
  for (const j of jobs) {
    if (j.status === 'sending') {
      j.status = 'pending';
      j.dispatchId = null;
      changed = true;
    }
  }
  if (changed) save(jobs);
}

function tick() {
  if (!store.get('settings.schedulerEnabled')) return;
  const jobs = list();
  if (!jobs.length) return;

  const now = Date.now();
  const graceMs = Math.max(0, Number(store.get('settings.schedulerGraceHours', 24))) * 3600000;
  let changed = false;

  for (const job of jobs) {
    // 1) destrava jobs que nunca responderam
    if (job.status === 'sending' && now - (job.dispatchedAt || 0) > SENDING_TIMEOUT) {
      job.status = 'pending';
      job.dispatchId = null;
      job.lastError = t('scheduler.noPageResponse');
      changed = true;
    }

    if (job.status !== 'pending' || job.runAt > now) continue;

    // 2) muito atrasado (app ficou fechado) -> nao dispara sem permissao
    const late = now - job.runAt;
    if (graceMs > 0 && late > graceMs && !job.sendLate) {
      job.status = 'missed';
      job.lastError = t('scheduler.expired', { hours: Math.round(late / 3600000) });
      changed = true;
      notifyMissed(job);
      continue;
    }

    // 3) conta precisa estar carregada e pronta
    const wc = webContentsFor(job.accountId);
    if (!wc) continue;
    if (!windows.isReady(job.accountId)) continue;

    // 4) despacha
    job.status = 'sending';
    job.attempts = (job.attempts || 0) + 1;
    job.dispatchId = job.id + ':' + Date.now().toString(36);
    job.dispatchedAt = now;
    job.lastError = null;
    dispatched.set(job.dispatchId, job.id);
    changed = true;

    try {
      wc.send('wa:run-job', job);
    } catch (err) {
      job.status = 'pending';
      job.dispatchId = null;
      job.lastError = err.message;
    }
  }

  if (changed) save(jobs);
}

/** Resposta vinda da pagina apos tentar enviar. */
function resolveJob(dispatchId, result) {
  const jobId = dispatched.get(dispatchId);
  if (!jobId) return; // duplicado ou despacho antigo
  dispatched.delete(dispatchId);

  const jobs = list();
  const job = jobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'sending') return;

  if (result && result.ok) {
    job.lastError = null;
    job.sentAt = Date.now();
    job.attempts = 0;
    const next = nextRun(job);
    if (next) { job.runAt = next; job.status = 'pending'; }
    else job.status = 'done';
    job.dispatchId = null;

    if (store.get('settings.notificationsEnabled') && store.get('settings.schedulerNotify') !== false) {
      notify(t('scheduler.sentTitle'), t('scheduler.sentBody', { name: job.chatName }), true);
    }
  } else {
    job.lastError = (result && result.error) || t('errors.unknownFailure');
    job.dispatchId = null;
    if (job.attempts >= MAX_ATTEMPTS) {
      job.status = 'failed';
      notify(t('scheduler.failedTitle'), `${job.chatName}: ${job.lastError}`, false);
    } else {
      job.status = 'pending';
      job.runAt = Date.now() + (BACKOFF[Math.min(job.attempts - 1, BACKOFF.length - 1)] || 600000);
    }
  }
  save(jobs);
}

function nextRun(job) {
  const d = new Date(job.runAt);
  const now = Date.now();
  const bump = () => {
    switch (job.repeat) {
      case 'daily': d.setDate(d.getDate() + 1); return true;
      case 'weekly': d.setDate(d.getDate() + 7); return true;
      case 'monthly': d.setMonth(d.getMonth() + 1); return true;
      case 'weekdays': {
        do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
        return true;
      }
      default: return false;
    }
  };
  if (!bump()) return null;
  // Se o app ficou fechado varios ciclos, avanca ate a proxima ocorrencia futura
  let guard = 0;
  while (d.getTime() <= now && guard++ < 400) bump();
  return d.getTime();
}

function webContentsFor(accountId) {
  let found = null;
  windows.eachView((wc, id) => { if (id === accountId) found = wc; });
  return found;
}

function notify(title, body, silent) {
  try { new Notification({ title, body, silent: !!silent }).show(); } catch (_) {}
}

function notifyMissed(job) {
  notify(t('scheduler.missedTitle'), t('scheduler.missedBody', { name: job.chatName }), false);
}

function notifyShell() {
  if (windows) windows.sendToShell('sched:changed', list());
  const w = windows && windows.getSettingsWin && windows.getSettingsWin();
  if (w && !w.isDestroyed()) w.webContents.send('sched:changed', list());
}

/** Dispara agora, ignorando o horario (usado pelo botao "Enviar agora"). */
function runNow(id) {
  const j = update(id, { status: 'pending', runAt: Date.now() - 1000, attempts: 0, sendLate: true });
  if (j) tick();
  return j;
}

module.exports = { start, stop, add, update, remove, list, resolveJob, runNow, tick };
