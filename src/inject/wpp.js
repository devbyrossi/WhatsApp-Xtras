/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// Camada de acesso ao WhatsApp. Usa @wppconnect/wa-js (window.WPP) quando
// disponivel e cai para automacao de DOM quando nao estiver.
// ---------------------------------------------------------------------------
const WA = WXtra.wa = {};

WA.hasWPP = () => !!(window.WPP && window.WPP.chat);

WA.ready = async function (timeout = 45000) {
  if (WA.hasWPP()) {
    try {
      if (window.WPP.isReady) return true;
      await window.WPP.webpack.onReady(() => {});
      await U.waitFor(() => window.WPP.isReady, timeout, 300);
      return !!window.WPP.isReady;
    } catch (_) { /* segue para DOM */ }
  }
  const el = await U.waitFor(() => document.querySelector('#pane-side, [data-testid="chat-list"]'), timeout, 400);
  return !!el;
};

WA.isLoggedIn = function () {
  if (WA.hasWPP()) { try { return window.WPP.conn.isAuthenticated(); } catch (_) {} }
  return !!document.querySelector('#pane-side');
};

// --------------------------------------------------------------------------- ids
WA.toChatId = function (phoneOrId) {
  const v = String(phoneOrId || '');
  if (v.includes('@')) return v;
  const digits = v.replace(/\D/g, '');
  return digits + '@c.us';
};

WA.isGroup = (id) => String(id).includes('@g.us');

// --------------------------------------------------------------------------- envio
WA.sendText = async function (chatId, text, opts) {
  const id = WA.toChatId(chatId);
  if (WA.hasWPP()) {
    const res = await window.WPP.chat.sendTextMessage(id, text, Object.assign({ createChat: true, detectMentioned: true }, opts || {}));
    return { ok: true, id: res && res.id };
  }
  return WA.sendTextDom(id, text);
};

WA.sendFile = async function (chatId, fileOrDataUrl, opts) {
  const id = WA.toChatId(chatId);
  if (!WA.hasWPP()) throw new Error('Envio de midia requer o modulo wa-js (instale as dependencias).');
  const res = await window.WPP.chat.sendFileMessage(id, fileOrDataUrl, Object.assign({ createChat: true, type: 'auto-detect' }, opts || {}));
  return { ok: true, id: res && res.id };
};

/** Fallback: digita na caixa de mensagem da conversa aberta. */
WA.sendTextDom = async function (chatId, text) {
  const current = WA.getActiveChatIdDom();
  if (chatId && current !== chatId) {
    await WA.openChat(chatId);
    await U.sleep(1200);
  }
  const box = await U.waitFor(
    () => document.querySelector('#main footer [contenteditable="true"][role="textbox"]'), 12000, 200
  );
  if (!box) throw new Error('Caixa de mensagem nao encontrada');

  box.focus();
  const lines = String(text).split('\n');
  for (let i = 0; i < lines.length; i++) {
    document.execCommand('insertText', false, lines[i]);
    if (i < lines.length - 1) {
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }));
      document.execCommand('insertLineBreak');
    }
  }
  box.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await U.sleep(220);

  const nativeSend = document.querySelector('#main footer [data-testid="send"], #main footer span[data-icon="send"]');
  const btn = nativeSend || Array.from(document.querySelectorAll('#main footer button[aria-label]'))
    .find((node) => WXtra.matchesNative(node.getAttribute('aria-label'), 'sendAction'));
  if (btn) (btn.closest('button') || btn).click();
  else box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, which: 13, bubbles: true }));
  await U.sleep(180);
  return { ok: true };
};

// --------------------------------------------------------------------------- navegacao
WA.openChat = async function (chatId) {
  const id = WA.toChatId(chatId);
  if (WA.hasWPP()) {
    await window.WPP.chat.openChatBottom(id).catch(async () => {
      await window.WPP.chat.openChatAt(id).catch(() => {});
    });
    return true;
  }
  location.href = 'https://web.whatsapp.com/send?phone=' + id.replace(/\D/g, '');
  return true;
};

WA.getActiveChat = async function () {
  if (WA.hasWPP()) {
    try {
      const c = window.WPP.chat.getActiveChat();
      if (c) return { id: c.id._serialized || String(c.id), name: c.name || (c.contact && c.contact.name) || c.formattedTitle || '', isGroup: WA.isGroup(c.id._serialized || '') };
    } catch (_) {}
  }
  const id = WA.getActiveChatIdDom();
  return id ? { id, name: WA.getActiveChatNameDom(), isGroup: WA.isGroup(id) } : null;
};

/**
 * Retorna o telefone real de uma conversa individual.
 *
 * O WhatsApp passou a usar IDs @lid em varias conversas. A parte numerica
 * desse ID e interna e nao e o telefone; consultamos o mapa LID → telefone
 * mantido pelo WhatsApp antes de copiar qualquer valor.
 */
WA.getPhoneNumber = async function (chatOrId) {
  const id = String(
    typeof chatOrId === 'string' ? chatOrId : (chatOrId && chatOrId.id) || ''
  );
  if (!id || WA.isGroup(id)) return '';

  const widPhone = (wid) => {
    const serialized = String(wid && (wid._serialized || wid.id || wid) || '');
    if (!/@(?:c\.us|s\.whatsapp\.net)$/i.test(serialized)) return '';
    const digits = serialized.split('@')[0].replace(/\D/g, '');
    return digits.length >= 7 ? digits : '';
  };

  // IDs tradicionais ja contem o telefone.
  const direct = widPhone(id);
  if (direct) return direct;

  // Para @lid, getPnLidEntry usa o mapeamento local sem expor o ID interno.
  if (WA.hasWPP() && /@lid$/i.test(id)) {
    try {
      const entry = await window.WPP.contact.getPnLidEntry(id);
      const phone = widPhone(entry && entry.phoneNumber);
      if (phone) return phone;
    } catch (_) {}
  }
  return '';
};

WA.getActiveChatIdDom = function () {
  const h = document.querySelector('#main header [data-id]');
  if (h) { try { return JSON.parse(h.getAttribute('data-id')).remote; } catch (_) {} }
  const msg = document.querySelector('#main [data-id]');
  if (msg) {
    const raw = msg.getAttribute('data-id');
    const m = raw && raw.match(/(?:true|false)_([^_]+)_/);
    if (m) return m[1];
  }
  return null;
};

/** ID da conversa ativa, priorizando o DOM e recorrendo ao estado do WPP. */
WA.getActiveChatId = function () {
  const fromDom = WA.getActiveChatIdDom();
  if (fromDom) return fromDom;
  if (WA.hasWPP()) {
    try {
      const chat = window.WPP.chat.getActiveChat();
      if (chat && chat.id) return chat.id._serialized || String(chat.id);
    } catch (_) {}
  }
  return '';
};

WA.getActiveChatNameDom = function () {
  const t = document.querySelector('#main header span[title]');
  return t ? t.getAttribute('title') : '';
};

// --------------------------------------------------------------------------- listagens
WA.listChats = async function (opts) {
  if (!WA.hasWPP()) throw new Error('Listagem completa requer o modulo wa-js.');
  const chats = await window.WPP.chat.list(Object.assign({ onlyGroups: false, count: -1 }, opts || {}));
  return chats.map((c) => ({
    id: c.id._serialized,
    name: c.name || c.formattedTitle || (c.contact && c.contact.pushname) || c.id.user,
    isGroup: !!c.isGroup,
    unread: c.unreadCount || 0,
    pinned: !!c.pin,
    archived: !!c.archive,
    muted: !!(c.mute && c.mute.expiration),
    lastMessageAt: c.t ? c.t * 1000 : 0
  }));
};

WA.listContacts = async function () {
  if (!WA.hasWPP()) throw new Error('Exportar contatos requer o modulo wa-js.');
  const list = await window.WPP.contact.list();
  return list.map((c) => ({
    id: c.id._serialized,
    phone: c.id.user,
    name: c.name || c.pushname || c.verifiedName || '',
    pushname: c.pushname || '',
    isBusiness: !!c.isBusiness,
    isMyContact: !!c.isMyContact
  }));
};

WA.getGroupMembers = async function (groupId) {
  if (!WA.hasWPP()) throw new Error('Exportar membros requer o modulo wa-js.');
  const members = await window.WPP.group.getParticipants(groupId);
  const out = [];
  for (const m of members) {
    const id = m.id._serialized || String(m.id);
    let name = '';
    try { const c = await window.WPP.contact.get(id); name = (c && (c.name || c.pushname)) || ''; } catch (_) {}
    out.push({ id, phone: (m.id.user || id.split('@')[0]), name, isAdmin: !!m.isAdmin || !!m.isSuperAdmin });
  }
  return out;
};

/**
 * Em mensagens de midia o WhatsApp guarda a miniatura em base64 dentro do
 * proprio `body`. Sem separar isso, a exportacao despejava o blob como se
 * fosse texto da conversa.
 */
const B64_MIME = { '/9j/': 'image/jpeg', iVBORw0: 'image/png', UklGR: 'image/webp', R0lGOD: 'image/gif' };

function splitThumb(raw) {
  const value = String(raw || '');
  for (const prefix of Object.keys(B64_MIME)) {
    if (value.startsWith(prefix)) return { body: '', thumb: `data:${B64_MIME[prefix]};base64,${value}` };
  }
  return { body: value, thumb: '' };
}

WA.getMessages = async function (chatId, count) {
  if (WA.hasWPP()) {
    const msgs = await window.WPP.chat.getMessages(chatId, { count: count || 200 });
    return msgs.map((m) => {
      const split = splitThumb(m.body || m.caption || '');
      return {
        id: m.id._serialized || String(m.id),
        fromMe: !!m.id.fromMe,
        author: (m.author && (m.author._serialized || m.author)) || (m.from && (m.from._serialized || m.from)) || '',
        body: split.body || (split.thumb ? (m.caption || '') : ''),
        thumb: split.thumb,
        type: m.type,
        t: (m.t || 0) * 1000
      };
    });
  }
  // Fallback DOM: le o que estiver renderizado
  return U.$$('#main [data-pre-plain-text]').map((el) => {
    const meta = el.getAttribute('data-pre-plain-text') || '';
    const m = meta.match(/\[(.*?)\]\s*(.*?):/);
    return {
      id: '',
      fromMe: !!el.closest('.message-out'),
      author: m ? m[2] : '',
      body: (el.innerText || '').trim(),
      type: 'chat',
      t: m ? Date.parse(m[1].split(' ').reverse().join(' ')) || 0 : 0
    };
  });
};

// --------------------------------------------------------------------------- acoes de chat
WA.checkNumber = async function (phone) {
  if (!WA.hasWPP()) return { exists: null };
  try {
    const r = await window.WPP.contact.queryExists(WA.toChatId(phone));
    return { exists: !!r, id: r && (r.wid && r.wid._serialized) };
  } catch (_) { return { exists: false }; }
};

WA.markUnread = async (chatId) => WA.hasWPP() && window.WPP.chat.markIsUnread(chatId);
WA.markRead = async (chatId) => WA.hasWPP() && window.WPP.chat.markIsRead(chatId);
WA.archive = async (chatId, on) => WA.hasWPP() && (on ? window.WPP.chat.archive(chatId) : window.WPP.chat.unarchive(chatId));
WA.pin = async (chatId, on) => WA.hasWPP() && (on ? window.WPP.chat.pin(chatId) : window.WPP.chat.unpin(chatId));
// `duration` e em segundos; `expiration` seria um timestamp unix. Passar a
// duracao como expiration silenciava ate uma data no passado, ou seja, nunca.
// Segundos negativos significam "para sempre", que o WhatsApp representa
// como expiration -1.
WA.mute = async function (chatId, seconds) {
  if (!WA.hasWPP()) return false;
  const n = Number(seconds) || 0;
  return window.WPP.chat.mute(chatId, n < 0 ? { expiration: -1 } : { duration: n });
};
WA.unmute = async (chatId) => WA.hasWPP() && window.WPP.chat.unmute(chatId);

/**
 * Foto de perfil como data-URL.
 *
 * A janela do popup roda em outra sessao e sob CSP propria, entao uma URL do
 * servidor do WhatsApp nao carregaria la. Baixamos aqui, onde a sessao existe,
 * e mandamos os bytes embutidos. O cache evita refazer isso a cada mensagem.
 */
WA._picCache = new Map();
/**
 * Baixa a midia de uma mensagem como data URL. Usado na exportacao para
 * mostrar figurinhas e imagens de verdade, e nao so um rotulo. O teto de
 * tamanho evita transformar a exportacao num arquivo gigante.
 */
WA.downloadMedia = async function (msgId, maxBytes) {
  if (!WA.hasWPP() || !window.WPP.chat.downloadMedia) return '';
  try {
    const blob = await window.WPP.chat.downloadMedia(msgId);
    const limit = Number(maxBytes) || 400 * 1024;
    if (!blob || !blob.size || blob.size > limit) return '';
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => resolve('');
      fr.readAsDataURL(blob);
    });
  } catch (_) { return ''; }
};

/**
 * Ficha da conversa para cabecalho de exportacao: o nome que VOCE salvou, o
 * nome que a PESSOA usa (pushname), telefone e username. Em ids `@lid` o
 * telefone nao esta no proprio id — vem do contato ou da tabela lid↔numero.
 */
WA.contactCard = async function (chatId) {
  const card = { id: chatId, saved: '', pushname: '', phone: '', username: '', isGroup: /@g\.us$/.test(chatId), members: 0 };
  if (!chatId) return card;
  try {
    const chat = (WA.store('ChatStore') || {}).get(chatId);
    card.saved = (chat && (chat.formattedTitle || chat.name)) || '';
    if (card.isGroup && chat && chat.groupMetadata && chat.groupMetadata.participants) {
      card.members = chat.groupMetadata.participants.length || 0;
    }
  } catch (_) {}
  if (card.isGroup) return card;

  try {
    const contact = (WA.store('ContactStore') || {}).get(chatId);
    if (contact) {
      card.saved = contact.name || card.saved;
      card.pushname = contact.pushname || contact.notifyName || '';
      card.username = contact.username || '';
      const pn = contact.phoneNumber && contact.phoneNumber.toString
        ? contact.phoneNumber.toString() : String(contact.phoneNumber || '');
      card.phone = pn.split('@')[0] || '';
    }
  } catch (_) {}

  if (!card.phone) {
    try {
      const entry = await window.WPP.contact.getPnLidEntry(chatId);
      const pn = entry && entry.phoneNumber;
      card.phone = (pn && (pn.id || String(pn._serialized || '').split('@')[0])) || '';
    } catch (_) {}
  }
  if (!card.phone && /@c\.us$/.test(chatId)) card.phone = chatId.split('@')[0];
  return card;
};

/** A mesma ficha, mas da conta conectada — o outro lado da conversa. */
WA.myCard = async function () {
  const me = WA.getMe() || '';
  const card = { id: me, saved: '', pushname: '', phone: String(me).split('@')[0], username: '', isGroup: false };
  try {
    const contact = (WA.store('ContactStore') || {}).get(me);
    if (contact) {
      card.pushname = contact.pushname || contact.notifyName || contact.formattedName || '';
      card.username = contact.username || '';
      const pn = contact.phoneNumber && contact.phoneNumber.toString
        ? contact.phoneNumber.toString() : '';
      if (pn) card.phone = pn.split('@')[0];
    }
  } catch (_) {}
  if (!card.pushname) {
    try {
      const profile = window.WPP && window.WPP.profile;
      if (profile && profile.getMyProfileName) card.pushname = (await profile.getMyProfileName()) || '';
    } catch (_) {}
  }
  return card;
};

/** +55 11 99999-8888 a partir de 5511999998888. */
WA.formatPhone = function (raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length >= 12 && digits.startsWith('55')) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);
    const meio = rest.length > 8 ? rest.slice(0, rest.length - 4) : rest.slice(0, 4);
    return `+55 ${ddd} ${meio}-${rest.slice(-4)}`;
  }
  return '+' + digits;
};

/** Nome de quem escreveu — em grupo, o id sozinho nao diz nada. */
WA.authorName = function (id, fallback) {
  if (!id) return fallback || '';
  try {
    const store = WA.store('ContactStore');
    const contact = store && store.get ? store.get(id) : null;
    const name = contact && (contact.name || contact.pushname || contact.formattedName);
    if (name) return name;
  } catch (_) {}
  // Sem contato salvo: o nome que a pessoa usa no proprio WhatsApp
  return fallback || String(id).split('@')[0];
};

/**
 * URL da foto no cache de miniaturas do WhatsApp (a mesma da lista de
 * conversas). Leitura sincrona: nao depende de rede nem de prazo, entao serve
 * para a notificacao. Quem precisa do arquivo baixa por fora (processo main).
 */
WA.profilePicUrl = function (chatId) {
  try {
    const store = WA.store('ProfilePicThumbStore');
    const model = store && store.get ? store.get(chatId) : null;
    return (model && (model.img || model.imgFull)) || '';
  } catch (_) { return ''; }
};

/**
 * URL da foto para a notificacao. Tenta o cache sincrono (miniatura e
 * contato do chat) e, se a foto ainda nao foi carregada, pede ao WhatsApp.
 */
WA.profilePicUrlAsync = async function (chatId) {
  const quick = WA.profilePicUrl(chatId);
  if (quick) return quick;
  try {
    const cs = WA.store('ChatStore');
    const chat = cs && cs.get ? cs.get(chatId) : null;
    const thumb = chat && chat.contact && chat.contact.profilePicThumb;
    const u = thumb && (thumb.img || thumb.imgFull);
    if (u) return u;
  } catch (_) {}
  try {
    if (WA.hasWPP() && window.WPP.contact && window.WPP.contact.getProfilePictureUrl) {
      return (await window.WPP.contact.getProfilePictureUrl(chatId)) || '';
    }
  } catch (_) {}
  return '';
};

WA.getProfilePic = async function (chatId) {
  if (!chatId) return '';
  if (WA._picCache.has(chatId)) return WA._picCache.get(chatId);
  if (!WA.hasWPP() || !window.WPP.contact || !window.WPP.contact.getProfilePictureUrl) return '';

  let out = '';
  try {
    const url = await window.WPP.contact.getProfilePictureUrl(chatId);
    if (url) {
      const res = await fetch(url);
      const blob = await res.blob();
      if (blob.size && blob.size < 512 * 1024) {
        out = await new Promise((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || ''));
          fr.onerror = () => resolve('');
          fr.readAsDataURL(blob);
        });
      }
    }
  } catch (_) { out = ''; }

  // Cache tambem do vazio: sem foto, nao adianta tentar de novo a cada mensagem
  WA._picCache.set(chatId, out);
  if (WA._picCache.size > 200) WA._picCache.delete(WA._picCache.keys().next().value);
  return out;
};

/**
 * Miniatura de uma mensagem de midia, para o popup de notificacao.
 *
 * A reducao acontece aqui, na pagina: mandar a midia original pelo IPC seriam
 * megabytes por notificacao. So imagem e figurinha — video e audio nao rendem
 * previa util e o download sairia caro.
 */
async function shrinkToDataUrl(blob, max) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  // PNG preserva a transparencia das figurinhas
  return canvas.toDataURL('image/png');
}

WA.getThumb = async function (msgId, type) {
  if (!WA.hasWPP() || !window.WPP.chat || !window.WPP.chat.downloadMedia) return '';
  if (!/^(image|sticker)$/.test(String(type || ''))) return '';
  try {
    const blob = await window.WPP.chat.downloadMedia(msgId);
    if (!blob || !blob.size || blob.size > 3 * 1024 * 1024) return '';
    return await shrinkToDataUrl(blob, 220);
  } catch (_) { return ''; }
};
WA.setPresence = async (available) => WA.hasWPP() && window.WPP.conn.markAvailable && (available ? window.WPP.conn.markAvailable() : window.WPP.conn.markUnavailable());

/**
 * "Modo fantasma": usa a mesma configuracao de privacidade "Confirmacoes de
 * leitura" que existe no proprio WhatsApp (conta/celular). Ligar aqui desliga
 * la tambem (e sincroniza entre os dispositivos) — nao ha como valer so para
 * uma conversa ou so para uma espiada, o WhatsApp nao expoe esse controle fino.
 * Como o WhatsApp mesmo avisa, grupos sempre mandam confirmacao de leitura.
 */
// A posse ("fomos nos que desligamos") fica no store, nao na memoria da pagina:
// um reload apagaria a marca e o desligar seguinte nao restauraria nada,
// deixando a conta presa em 'none'. Ela tambem evita religar sozinho uma
// escolha que o usuario fez no proprio WhatsApp.
WA._ghostReadBusy = false;
WA.setGhostRead = async function (on) {
  if (!WA.hasWPP() || !window.WPP.privacy) return false;
  if (WA._ghostReadBusy) return true; // setSetting reemite wa:settings; evita reentrada
  const want = on ? 'none' : 'all';
  WA._ghostReadBusy = true;
  try {
    const owned = !!WXtra.settings().ghostReadOwned;
    const cur = await window.WPP.privacy.get();
    const actual = cur && cur.readReceipts;

    // Ja esta no estado desejado: so acerta a posse.
    if (actual === want) {
      if (owned !== !!on) await WXtra.setSetting({ ghostReadOwned: !!on });
      return true;
    }
    // Desligado e a confirmacao nao foi desligada por nos: respeitamos a
    // escolha feita no proprio WhatsApp e nao tocamos.
    if (!on && !owned) return true;

    await window.WPP.privacy.setReadReceipts(want);
    await WXtra.setSetting({ ghostReadOwned: !!on });
    console.log(`[WA X] confirmacao de leitura -> ${want}`);
    return true;
  } catch (err) {
    console.warn('[WA X] modo fantasma indisponivel: ' + err.message);
    return false;
  } finally {
    WA._ghostReadBusy = false;
  }
};

/**
 * Reparo manual: forca a confirmacao de leitura de volta para 'all',
 * ignorando a marca de posse. Serve para destravar uma conta que ficou em
 * 'none' — inclusive por bugs antigos deste app.
 */
WA.forceReadReceipts = async function (on) {
  if (!WA.hasWPP() || !window.WPP.privacy) return false;
  try {
    await window.WPP.privacy.setReadReceipts(on ? 'all' : 'none');
    await WXtra.setSetting({ ghostReadOwned: false, ghostRead: !on });
    return true;
  } catch (err) {
    console.warn('[WA X] nao foi possivel restaurar: ' + err.message);
    return false;
  }
};

/**
 * "Espiada": bloqueio LOCAL e momentaneo da confirmacao de leitura.
 *
 * Diferente do modo fantasma — que altera a configuracao da conta, sincroniza
 * com o celular e vale para todas as conversas — aqui apenas interceptamos a
 * funcao interna que o WhatsApp chama ao abrir uma conversa. Nada e enviado ao
 * servidor, nada sincroniza e o estado morre ao recarregar a pagina.
 *
 * O check azul depende do sendSeen; o "entregue" (cinza) e enviado pelo
 * servidor e continua normal, como deve ser.
 */
WA.peek = false;
WA._peekPatched = false;
// Conversas espiadas cuja confirmacao ficou represada, para liberar na saida.
WA._peekPending = new Set();

/** O sendSeen recebe ou o proprio ChatModel ou { chat, threadId, ... }. */
function peekChatId(args) {
  const a = args && args[0];
  if (!a) return '';
  const chat = a.chat || a;
  const id = chat && chat.id;
  return id ? (id._serialized || String(id)) : '';
}

/**
 * Substitui uma propriedade mesmo quando ela e um getter do webpack.
 * Retorna true so se a leitura seguinte devolver de fato o novo valor.
 */
function forceProp(obj, key, value) {
  try { obj[key] = value; } catch (_) {}
  if (obj[key] === value) return true;
  try {
    Object.defineProperty(obj, key, { value, writable: true, configurable: true });
  } catch (_) {}
  if (obj[key] === value) return true;
  // Getter nao configuravel: ultima tentativa redefinindo como getter.
  try {
    Object.defineProperty(obj, key, { get: () => value, configurable: true });
  } catch (_) {}
  return obj[key] === value;
}

/**
 * Aplica o patch no MODULO REAL do registro do WhatsApp.
 *
 * Detalhe que fez a primeira versao falhar: `WPP.whatsapp.functions.sendSeen`
 * e apenas o *binding* que o wa-js usa para chamar o WhatsApp. O codigo do
 * proprio WhatsApp nunca passa por esse objeto — ele chama direto o modulo no
 * registro interno. Patchear so o binding interceptava as chamadas do wa-js e
 * deixava passar exatamente as que importam: as da interface ao abrir a
 * conversa. Aqui resolvemos o moduleId via `_moduleIdMap` e alteramos o modulo
 * que o WhatsApp realmente executa.
 */
function patchRealModule(exportedFn, wrapped) {
  const W = window.WPP;
  const idMap = W && W.whatsapp && W.whatsapp._moduleIdMap;
  const loader = W && W.loader;
  if (!idMap || !loader || typeof loader.moduleRequire !== 'function') return null;

  let moduleId;
  try { moduleId = idMap.get(exportedFn); } catch (_) { moduleId = null; }
  if (!moduleId) return null;

  let mod;
  try { mod = loader.moduleRequire(moduleId); } catch (_) { mod = null; }
  if (!mod) return null;

  // Descobrimos o nome da propriedade comparando com a funcao exportada
  const patched = [];
  for (const key of Object.keys(mod)) {
    let val;
    try { val = mod[key]; } catch (_) { continue; }
    if (val !== exportedFn) continue;
    if (forceProp(mod, key, wrapped)) patched.push(`${moduleId}.${key}`);
  }
  return patched.length ? patched : null;
}

WA.initPeekGuard = function () {
  if (WA._peekPatched) return true;
  const fns = window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.functions;
  if (!fns || typeof fns.sendSeen !== 'function') {
    console.warn('[WA X] espiada indisponivel: sendSeen nao encontrado');
    return false;
  }

  const original = fns.sendSeen;
  const wrapped = function (...args) {
    if (!WA.peek) return original.apply(this, args);
    const id = peekChatId(args);
    if (id) WA._peekPending.add(id);
    console.log('[WA X] espiada: leitura represada' + (id ? ' (' + id + ')' : ''));
    return Promise.resolve();
  };

  // 1) O modulo real, que e o que a interface do WhatsApp executa.
  const real = patchRealModule(original, wrapped);
  // 2) O binding do wa-js, para as chamadas que passam por ele (markIsRead).
  const binding = forceProp(fns, 'sendSeen', wrapped);

  if (!real) {
    console.warn('[WA X] espiada: nao foi possivel alcancar o modulo real do WhatsApp'
      + (binding ? ' (so o binding do wa-js foi interceptado — a interface ainda envia confirmacao)' : ''));
    return false;
  }

  WA._peekPatched = true;
  WA._peekPatchInfo = { real, binding };
  console.log(`[WA X] espiada pronta — modulo real interceptado: ${real.join(', ')}`);
  return true;
};

/** Diagnostico legivel do estado do patch (usado no painel). */
WA.peekStatus = function () {
  if (!WA._peekPatched) return 'nao aplicada';
  const i = WA._peekPatchInfo || {};
  return `modulo real: ${(i.real || []).join(', ')} | binding wa-js: ${i.binding ? 'ok' : 'nao'}`;
};

/** Liga/desliga a espiada. Retorna false se a interceptacao nao esta disponivel. */
WA.setPeek = function (on) {
  if (on && !WA.initPeekGuard()) return false;
  WA.peek = !!on;
  return true;
};

WA.peekPendingCount = () => WA._peekPending.size;

/** Sai da espiada descartando as leituras represadas (ninguem fica sabendo). */
WA.clearPeek = function () {
  const n = WA._peekPending.size;
  WA._peekPending.clear();
  return n;
};

/**
 * Libera as leituras represadas: a confirmacao sai agora e a pessoa ve o check
 * azul neste momento, nao no momento em que voce realmente leu.
 * Exige WA.peek ja desligado, senao o proprio wrapper represaria de novo.
 */
WA.flushPeek = async function () {
  const ids = Array.from(WA._peekPending);
  WA._peekPending.clear();
  let done = 0;
  for (const id of ids) {
    try { await window.WPP.chat.markIsRead(id); done++; }
    catch (err) { console.warn(`[WA X] espiada: falha ao liberar ${id}: ${err.message}`); }
  }
  if (ids.length) console.log(`[WA X] espiada: ${done}/${ids.length} conversa(s) marcada(s) como lida(s)`);
  return done;
};

/**
 * Acesso aos stores internos do WhatsApp expostos pelo wa-js.
 * Eles sao ligados de forma preguicosa: por isso a espera.
 */
/**
 * Registra um evento do wa-js sem deixar a falha derrubar quem chamou.
 * O wa-js as vezes nao consegue se ligar aos modulos internos do WhatsApp e
 * lanca na hora do registro; quando isso acontece seguimos sem o evento.
 */
WA.onEvent = function (name, fn) {
  try {
    if (!window.WPP || typeof window.WPP.on !== 'function') throw new Error('WPP.on indisponivel');
    window.WPP.on(name, fn);
    (WA._events || (WA._events = [])).push(name);
    return true;
  } catch (err) {
    console.warn(`[WA X] evento "${name}" indisponivel: ${err.message}`);
    return false;
  }
};

/**
 * Abre a conversa parando na mensagem indicada. `openChatAt` do wa-js resolve a
 * mensagem pelo store e posiciona a lista nela; quando a mensagem nao esta mais
 * carregada, abrimos a conversa e procuramos a bolha no DOM — mensagem apagada
 * continua la como "Mensagem apagada", com o mesmo data-id.
 */
WA.openChatAtMessage = async function (chatId, msgId) {
  if (!chatId) return false;
  if (msgId && WA.hasWPP() && window.WPP.chat.openChatAt) {
    try {
      await window.WPP.chat.openChatAt(chatId, msgId);
      WA.highlightMessage(msgId);
      return true;
    } catch (_) {}
  }
  await WA.openChat(chatId);
  return WA.highlightMessage(msgId);
};

/** Rola ate a bolha e pisca por alguns segundos, para o olho achar. */
WA.highlightMessage = async function (msgId) {
  if (!msgId) return false;
  const selector = `#main [data-id="${window.CSS && CSS.escape ? CSS.escape(msgId) : msgId}"]`;
  const node = await U.waitFor(() => document.querySelector(selector), 5000, 200);
  if (!node) return false;
  node.scrollIntoView({ block: 'center', behavior: 'smooth' });
  node.classList.add('wx-jump');
  setTimeout(() => node.classList.remove('wx-jump'), 2600);
  return true;
};

/**
 * Fecha a conversa aberta e volta para a tela inicial (a de boas-vindas do
 * Xtra). `Cmd.closeChat` exige o modelo da conversa ativa: chamado sem ele, o
 * WhatsApp quebra por dentro. `getActiveChat` as vezes devolve null mesmo com
 * conversa aberta, entao o ChatStore e a segunda fonte.
 */
WA.closeChat = async function () {
  const Cmd = WA.store('Cmd');
  if (!Cmd || typeof Cmd.closeChat !== 'function') return false;
  let chat = null;
  if (WA.hasWPP()) { try { chat = window.WPP.chat.getActiveChat(); } catch (_) {} }
  if (!chat) {
    const ChatStore = WA.store('ChatStore');
    const models = ChatStore && ChatStore.getModelsArray ? ChatStore.getModelsArray() : [];
    chat = models.find((c) => c.active) || null;
  }
  if (!chat) return false;
  try { Cmd.closeChat(chat); return true; } catch (_) { return false; }
};

/**
 * Historico de ligacoes. O WhatsApp nao expoe um store proprio para isso: cada
 * ligacao vira uma mensagem `call_log` na conversa, com resultado, duracao e se
 * era video. `callCreator` diz quem ligou — e assim sabemos entrada ou saida.
 */
WA.recentCalls = function (limit) {
  const MsgStore = WA.store('MsgStore');
  if (!MsgStore || !MsgStore.getModelsArray) return [];
  const ChatStore = WA.store('ChatStore');
  const sid = (v) => (v && v.toString ? String(v.toString()) : String(v || ''));
  const me = sid(WA.getMe());

  return MsgStore.getModelsArray()
    .filter((m) => m && m.type === 'call_log')
    .sort((a, b) => (b.t || 0) - (a.t || 0))
    .slice(0, limit || 8)
    .map((m) => {
      const chatId = sid(m.from) || sid(m.to);
      let name = '';
      try {
        const chat = ChatStore && ChatStore.get ? ChatStore.get(chatId) : null;
        name = (chat && (chat.formattedTitle || chat.name)) || '';
      } catch (_) {}
      return {
        id: sid(m.id),
        chatId,
        name: name || chatId.split('@')[0],
        outcome: m.callOutcome || '',
        duration: Number(m.callDuration) || 0,
        video: !!m.isVideoCall,
        outgoing: !!me && sid(m.callCreator) === me,
        t: (Number(m.t) || 0) * 1000
      };
    });
};

WA.store = function (name) {
  try { return (window.WPP && window.WPP.whatsapp && window.WPP.whatsapp[name]) || null; }
  catch (_) { return null; }
};

WA.waitStore = function (name, timeout) {
  return U.waitFor(() => {
    const s = WA.store(name);
    return s && typeof s.getModelsArray === 'function' ? s : null;
  }, timeout || 30000, 500);
};

WA.getMe = function () {
  if (!WA.hasWPP()) return null;
  try {
    const me = window.WPP.conn.getMyUserId();
    return me ? (me._serialized || String(me)) : null;
  } catch (_) { return null; }
};

/**
 * Conta CONVERSAS com mensagens nao lidas, nao o total de mensagens — e assim
 * que o WhatsApp mostra no icone. Grupos silenciados e arquivados ficam de fora,
 * senao um grupo movimentado sozinho estoura o contador.
 */
function isMuted(c) {
  const m = c && c.mute;
  if (!m) return false;
  if (m.isMuted === true) return true;
  const exp = Number(m.expiration || c.muteExpiration || 0);
  if (!exp) return false;
  // O WhatsApp guarda em segundos; -1 significa "para sempre"
  return exp === -1 || exp * 1000 > Date.now();
}
// Exposto porque as notificacoes precisam da mesma leitura de "silenciado":
// olhar so `mute.isMuted` ignora o silencio com prazo e o popup vazava.
WA.isMuted = isMuted;
WA.isChatMuted = function (chatId) {
  try { return isMuted((WA.store('ChatStore') || {}).get(chatId)); }
  catch (_) { return false; }
};

WA.totalUnread = function () {
  const ChatStore = WA.store('ChatStore');
  if (ChatStore && ChatStore.getModelsArray) {
    try {
      return ChatStore.getModelsArray()
        .filter((c) => !c.archive && !isMuted(c) && c.unreadCount > 0)
        .length;
    } catch (_) {}
  }
  // Fallback: conta as linhas da lista que exibem contador de nao lidas
  return U.$$('#pane-side [role="listitem"], #pane-side [role="row"]')
    .filter((row) => {
      const marker = Array.from(row.querySelectorAll('[aria-label]'))
        .find((node) => WXtra.matchesNative(node.getAttribute('aria-label'), 'unread'));
      return /(^|\s)\d+(\s|$)/.test((marker || {}).textContent || '');
    })
    .length;
};

// --------------------------------------------------------------------------- eventos
WA.onMessage = function (fn) {
  if (WA.hasWPP()) {
    try { window.WPP.on('chat.new_message', fn); return; } catch (_) {}
  }
  // Fallback: observa a lista de mensagens
  const main = document.querySelector('#main');
  if (main) U.observe(main, U.throttle(() => fn(null), 800));
};

WA.onRevoke = function (fn) {
  if (!WA.hasWPP()) return;
  try { window.WPP.on('chat.msg_revoke', fn); } catch (_) {}
};
