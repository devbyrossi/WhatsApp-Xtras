/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// WA X core: namespace, ponte IPC, estado e utilitarios de DOM.
// Roda no mundo principal da pagina web.whatsapp.com.
// ---------------------------------------------------------------------------
if (window.WXtra) { return; }

const CH = '__WXTRA__';
const I18N = (window.__WXTRA_ASSETS__ && window.__WXTRA_ASSETS__.i18n) || {};

function i18nGet(object, key) {
  return String(key).split('.').reduce((value, part) => (
    value && typeof value === 'object' ? value[part] : undefined
  ), object);
}

function i18nInterpolate(value, variables) {
  if (typeof value !== 'string') return value;
  return String(value).replace(/\{([\w.-]+)\}/g, (match, name) => {
    const replacement = i18nGet(variables || {}, name);
    return replacement === undefined || replacement === null ? match : String(replacement);
  });
}

const WXtra = window.WXtra = {
  version: (window.__WXTRA_ASSETS__ && window.__WXTRA_ASSETS__.appVersion)
    || (window.wxtraBridge && window.wxtraBridge.appVersion) || '1.0.0',
  state: {
    settings: {},
    quickReplies: [],
    labels: [],
    chatLabels: {},
    notes: {},
    windowFocused: true,
    locked: false,
    bulk: { running: false, paused: false, sent: 0, total: 0, failed: 0, cancel: false }
  },
  bus: new EventTarget(),
  _pending: new Map(),
  _reqId: 0
};

WXtra.locale = I18N.locale || I18N.fallbackLocale || 'und';
WXtra.t = function (key, variables) {
  let value = i18nGet(I18N.messages || {}, key);
  if (value === undefined) value = i18nGet(I18N.fallbackMessages || {}, key);
  return i18nInterpolate(value === undefined ? key : value, variables);
};
WXtra.ts = function (source, variables) {
  let value = I18N.messages && I18N.messages.$source && I18N.messages.$source[source];
  if (value === undefined && I18N.messages && I18N.messages.$meta && I18N.messages.$meta.source === true) value = source;
  if (value === undefined) value = I18N.fallbackMessages && I18N.fallbackMessages.$source && I18N.fallbackMessages.$source[source];
  return i18nInterpolate(value === undefined ? source : value, variables);
};
WXtra.nativeTerms = function (key) {
  const active = i18nGet(I18N.messages || {}, 'native.' + key);
  const fallback = i18nGet(I18N.fallbackMessages || {}, 'native.' + key);
  return [...new Set([].concat(Array.isArray(active) ? active : [], Array.isArray(fallback) ? fallback : []))];
};
WXtra.matchesNative = function (value, key, exact) {
  const normalize = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const haystack = normalize(value);
  return WXtra.nativeTerms(key).some((term) => exact ? haystack === normalize(term) : haystack.includes(normalize(term)));
};
document.documentElement.lang = WXtra.locale;
document.documentElement.dir = WXtra.t('$meta.direction') || 'ltr';

// --------------------------------------------------------------------------- ponte
WXtra.send = function (channel, payload) {
  window.postMessage({ [CH]: true, dir: 'out', kind: 'send', channel, payload }, location.origin);
};

WXtra.invoke = function (channel, payload) {
  const reqId = ++WXtra._reqId;
  return new Promise((resolve) => {
    WXtra._pending.set(reqId, resolve);
    window.postMessage({ [CH]: true, dir: 'out', kind: 'invoke', channel, payload, reqId }, location.origin);
    setTimeout(() => {
      if (WXtra._pending.has(reqId)) {
        WXtra._pending.delete(reqId);
        resolve({ ok: false, error: 'timeout' });
      }
    }, 30000);
  });
};

window.addEventListener('message', (ev) => {
  // So mensagens desta propria janela: iframes e outras janelas ficam de fora
  if (ev.source !== window || ev.origin !== location.origin) return;
  const d = ev.data;
  if (!d || d[CH] !== true || d.dir !== 'in') return;
  if (d.type === 'reply') {
    const fn = WXtra._pending.get(d.reqId);
    if (typeof fn === 'function') { WXtra._pending.delete(d.reqId); fn(d.payload); }
    return;
  }
  // Tipo de evento controlado por quem postou: so nomes simples
  if (typeof d.type !== 'string' || !/^[\w:.-]{1,64}$/.test(d.type)) return;
  WXtra.bus.dispatchEvent(new CustomEvent(d.type, { detail: d.payload }));
});

WXtra.on = (type, fn) => WXtra.bus.addEventListener(type, (e) => fn(e.detail));
WXtra.emit = (type, detail) => WXtra.bus.dispatchEvent(new CustomEvent(type, { detail }));

// --------------------------------------------------------------------------- utils
const U = WXtra.u = {
  $: (sel, root) => (root || document).querySelector(sel),
  $$: (sel, root) => Array.from((root || document).querySelectorAll(sel)),

  el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'style' && typeof attrs[k] === 'object') Object.assign(n.style, attrs[k]);
      else if (k.startsWith('on') && typeof attrs[k] === 'function') n.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
      else if (k === 'html') n.replaceChildren(U.safeHtml(WXtra.ts(attrs[k])));
      else if (attrs[k] != null) n.setAttribute(k, (k === 'title' || k === 'placeholder' || k === 'aria-label') ? WXtra.ts(attrs[k]) : attrs[k]);
    }
    for (const c of [].concat(children || [])) {
      if (c == null) continue;
      // So um No de verdade entra como no; qualquer outra coisa (texto de erro,
      // nome de contato...) vira nodo de TEXTO, nunca HTML.
      if (c instanceof Node) n.appendChild(c);
      else n.appendChild(document.createTextNode(WXtra.ts(String(c))));
    }
    return n;
  },

  /**
   * HTML de icones/trechos para o DOM, sem script: o template e inerte, e o
   * que sobra depois da limpeza (elementos ativos, on*=, javascript:) e adotado.
   */
  safeHtml(markup) {
    // DOMParser: documento inerte (nada executa), sem atribuir innerHTML a elemento vivo
    const doc = new DOMParser().parseFromString('<body>' + String(markup == null ? '' : markup), 'text/html');
    doc.body.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style').forEach((n) => n.remove());
    doc.body.querySelectorAll('*').forEach((n) => {
      for (const attr of Array.from(n.attributes)) {
        const name = attr.name.toLowerCase();
        const val = String(attr.value).trim().toLowerCase();
        if (name.startsWith('on') || ((name === 'href' || name === 'xlink:href' || name === 'src') && /^(javascript|data:text\/html)/.test(val))) {
          n.removeAttribute(attr.name);
        }
      }
    });
    const frag = document.createDocumentFragment();
    while (doc.body.firstChild) frag.appendChild(document.adoptNode(doc.body.firstChild));
    return frag;
  },

  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),

  rand: (min, max) => Math.floor(min + Math.random() * (max - min)),

  async waitFor(fn, timeout = 20000, interval = 200) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { const v = fn(); if (v) return v; } catch (_) {}
      await U.sleep(interval);
    }
    return null;
  },

  /** Observador proprio (alvos pequenos ou com opcoes especificas). */
  observeRaw(target, fn, opts) {
    const mo = new MutationObserver(fn);
    mo.observe(target || document.body, opts || { childList: true, subtree: true });
    return mo;
  },

  /**
   * Quem observa o `document.body` divide UM so MutationObserver. Eram ~10
   * observadores recebendo cada mutacao do WhatsApp (rolar uma conversa gera
   * milhares); agora e um registro de mutacoes e uma rodada de varreduras a
   * cada 150 ms, e nada roda enquanto a pagina esta oculta (conta inativa).
   */
  _hub: { subs: new Set(), mo: null, timer: null, dirty: false },
  observe(target, fn, opts) {
    if (opts || (target && target !== document.body)) return U.observeRaw(target, fn, opts);
    const h = U._hub;
    h.subs.add(fn);
    if (!h.mo) {
      h.mo = new MutationObserver(() => { h.dirty = true; U._hubKick(); });
      h.mo.observe(document.body, { childList: true, subtree: true });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) U._hubKick(); });
    }
    return { disconnect: () => { h.subs.delete(fn); } };
  },
  _hubKick() {
    const h = U._hub;
    if (h.timer || document.hidden) return; // oculta: acumula e roda ao reaparecer
    h.timer = setTimeout(() => {
      h.timer = null;
      if (!h.dirty) return;
      h.dirty = false;
      for (const f of Array.from(h.subs)) { try { f(); } catch (_) {} }
    }, 150);
  },

  /** setInterval que nao gasta CPU com a pagina oculta. */
  every(fn, ms) {
    return setInterval(() => { if (!document.hidden) fn(); }, ms);
  },

  debounce(fn, ms) {
    let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  },

  throttle(fn, ms) {
    let last = 0, t;
    return (...a) => {
      const now = Date.now();
      if (now - last >= ms) { last = now; fn(...a); }
      else { clearTimeout(t); t = setTimeout(() => { last = Date.now(); fn(...a); }, ms - (now - last)); }
    };
  },

  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  csv(rows) {
    return rows.map((r) => r.map((c) => {
      let v = c == null ? '' : String(c);
      // Injecao de formula: uma mensagem "=HYPERLINK(...)" viraria comando no Excel
      if (/^[=@\t\r]|^[+-](?![\d.,\s]*$)/.test(v)) v = "'" + v;
      return /[";\n,]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(',')).join('\r\n');
  },

  parseList(text) {
    // Aceita CSV, TSV ou uma coluna de numeros. Retorna [{phone, name, vars:{}}]
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const sep = lines[0].includes(';') ? ';' : (lines[0].includes('\t') ? '\t' : ',');
    let header = null;
    const first = lines[0].split(sep).map((s) => s.trim().toLowerCase());
    const phoneHeaders = WXtra.t('parsing.phoneHeaders');
    if (first.some((c) => Array.isArray(phoneHeaders) && phoneHeaders.map((h) => String(h).toLowerCase()).includes(c))) { header = first; lines.shift(); }

    return lines.map((line) => {
      const cols = line.split(sep).map((s) => s.trim().replace(/^"|"$/g, ''));
      if (!header) return { phone: U.normPhone(cols[0]), name: cols[1] || '', vars: { nome: cols[1] || '' } };
      const obj = {};
      header.forEach((h, i) => { obj[h] = cols[i] || ''; });
      const phoneKeys = Array.isArray(phoneHeaders) ? phoneHeaders : [];
      const nameKeys = WXtra.t('parsing.nameHeaders');
      const phone = phoneKeys.map((key) => obj[String(key).toLowerCase()]).find(Boolean) || cols[0];
      const name = (Array.isArray(nameKeys) ? nameKeys : []).map((key) => obj[String(key).toLowerCase()]).find(Boolean) || '';
      return { phone: U.normPhone(phone), name, vars: obj };
    }).filter((x) => x.phone);
  },

  normPhone(v) {
    let d = String(v || '').replace(/\D/g, '');
    if (!d) return '';
    return d;
  },

  template(text, vars, contact) {
    return String(text || '').replace(/\{\{?\s*([\w.-]+)\s*\}?\}/g, (m, key) => {
      const k = key.toLowerCase();
      if (vars && vars[k] != null) return vars[k];
      if (k === 'nome' || k === 'name') return (contact && contact.name) || '';
      if (k === 'primeironome' || k === 'firstname') return String((contact && contact.name) || '').split(' ')[0];
      if (k === 'telefone' || k === 'phone') return (contact && contact.phone) || '';
      if (k === 'data' || k === 'date') return new Date().toLocaleDateString(WXtra.locale);
      if (k === 'hora' || k === 'time') return new Date().toLocaleTimeString(WXtra.locale, { hour: '2-digit', minute: '2-digit' });
      if (k === 'saudacao' || k === 'greeting') { const h = new Date().getHours(); return h < 12 ? WXtra.t('template.goodMorning') : h < 18 ? WXtra.t('template.goodAfternoon') : WXtra.t('template.goodEvening'); }
      return m;
    });
  },

  fmtDate(ts) {
    const d = new Date(ts);
    return d.toLocaleString(WXtra.locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  copy(text) { WXtra.send('clipboard:write', String(text)); }
};

WXtra.settings = () => WXtra.state.settings || {};
WXtra.setSetting = (patch) => WXtra.invoke('app:set-settings', patch);
