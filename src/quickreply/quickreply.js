/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Renderer do popup de resposta rapida.
 *
 * O main e a fonte da verdade: manda a lista inteira a cada mudanca e aqui
 * apenas desenhamos. Como isso redesenha tudo, os rascunhos ja digitados sao
 * guardados por id e devolvidos ao input — senao uma mensagem nova chegando
 * apagaria o que o usuario estava escrevendo.
 */
const stack = document.getElementById('stack');
const tr = (key, variables) => window.quick.i18n.t(key, variables);
document.documentElement.lang = window.quick.i18n.locale;
document.documentElement.dir = window.quick.i18n.direction;
document.title = tr('quickReply.title');
const drafts = new Map();   // id -> texto em edicao
let items = [];

const EMOJIS = [
  '😀', '😂', '🥹', '😅', '😊', '😍', '😘', '😎', '🤔',
  '😴', '🙄', '😢', '😭', '😡', '🥺', '😱', '🤗', '🤝',
  '👍', '👎', '👏', '🙏', '💪', '👌', '✌️', '🤙', '👋',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '💔', '✨',
  '🔥', '🎉', '🎊', '🥳', '😉', '😜', '🤣', '💀', '🙃',
  '✅', '❌', '⚠️', '⏰', '📌', '💬', '📷', '🎵', '☕'
];

const MUTES = [
  { label: '1 h', seconds: 3600 },
  { label: '4 h', seconds: 4 * 3600 },
  { label: '8 h', seconds: 8 * 3600 },
  { labelKey: 'quickReply.day1', seconds: 24 * 3600 },
  { labelKey: 'quickReply.days7', seconds: 7 * 24 * 3600 },
  { labelKey: 'quickReply.forever', seconds: -1 }
];

const ICON = {
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M18 8a6 6 0 0 0-9.3-5M6 9v.75A8.97 8.97 0 0 1 3.7 15.8c1.7.6 3.5 1 5.4 1.3m5.7 0c-1.9.3-3.8.3-5.7 0m5.7 0a3 3 0 0 1-5.7 0M18 9v.75c0 .9.1 1.7.4 2.5"/></svg>',
  emoji: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0" stroke-linecap="round"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>',
  person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0" stroke-linecap="round"/></svg>',
  group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8.5" r="3"/><path d="M2.5 19a6.5 6.5 0 0 1 13 0M16 6.2a2.8 2.8 0 0 1 0 5.4M17.5 19a6 6 0 0 0-1.6-4" stroke-linecap="round"/></svg>'
};

const el = (tag, attrs, kids) => {
  const n = document.createElement(tag);
  if (attrs) for (const k of Object.keys(attrs)) {
    const v = attrs[k];
    if (v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of [].concat(kids || [])) {
    if (c == null || c === false) continue;
    n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  return n;
};

function formatTime(value) {
  const date = new Date(Number(value) || Date.now());
  return date.toLocaleTimeString(window.quick.i18n.locale, { hour: '2-digit', minute: '2-digit' });
}

function card(item) {
  const status = el('span', { class: 'status' });
  const input = el('input', {
    class: 'reply', type: 'text', placeholder: tr('quickReply.placeholder'), autocomplete: 'off',
    value: drafts.get(item.id) || ''
  });
  const sendBtn = el('button', { class: 'send', title: tr('quickReply.sendEnter'), html: ICON.send });
  const emojiPanel = el('div', { class: 'emoji-panel' });
  const mutePanel = el('div', { class: 'mute-panel' });

  // ---- emoji
  for (const e of EMOJIS) {
    emojiPanel.appendChild(el('button', {
      type: 'button',
      onclick: () => {
        const at = input.selectionStart == null ? input.value.length : input.selectionStart;
        input.value = input.value.slice(0, at) + e + input.value.slice(input.selectionEnd ?? at);
        drafts.set(item.id, input.value);
        input.focus();
        input.selectionStart = input.selectionEnd = at + e.length;
        window.quick.typing(item.id);
      }
    }, [e]));
  }

  // ---- silenciar
  const doMute = async (seconds) => {
    mutePanel.classList.remove('open');
    status.textContent = tr('quickReply.muting');
    status.className = 'status';
    const r = await window.quick.mute(item.id, seconds);
    if (!r || !r.ok) {
      status.textContent = (r && r.error) || tr('quickReply.failed');
      status.className = 'status err';
    }
  };
  const muteGrid = el('div', { class: 'mute-grid' });
  for (const m of MUTES) {
    muteGrid.appendChild(el('button', { type: 'button', onclick: () => doMute(m.seconds) }, [m.labelKey ? tr(m.labelKey) : m.label]));
  }
  const customQty = el('input', {
    class: 'reply', type: 'number', min: '1', value: '2',
    style: 'flex:0 0 58px;padding:5px 8px;text-align:center;font-size:12px'
  });
  const customUnit = el('select', {
    class: 'reply',
    style: 'flex:1;padding:5px 8px;font-size:12px'
  }, [
    el('option', { value: '3600' }, [tr('quickReply.hours')]),
    el('option', { value: '86400' }, [tr('quickReply.days')])
  ]);
  mutePanel.appendChild(el('div', { class: 'mute-title' }, [tr('quickReply.muteFor')]));
  mutePanel.appendChild(muteGrid);
  mutePanel.appendChild(el('div', { class: 'row', style: 'margin-top:4px' }, [
    customQty, customUnit,
    el('button', {
      class: 'link', type: 'button', style: 'padding:0 6px',
      onclick: () => {
        const n = Math.max(1, Number(customQty.value) || 1);
        doMute(n * Number(customUnit.value));
      }
    }, ['OK'])
  ]));

  // ---- envio
  const submit = async () => {
    const text = input.value.trim();
    if (!text) return input.focus();
    sendBtn.disabled = true;
    input.disabled = true;
    status.textContent = tr('quickReply.sending');
    status.className = 'status';

    const r = await window.quick.send(item.id, text);
    if (r && r.ok) {
      status.textContent = tr('quickReply.sent');
      status.className = 'status ok';
      drafts.delete(item.id);
      setTimeout(() => window.quick.close(item.id), 700);
    } else {
      status.textContent = (r && r.error) || tr('quickReply.failed');
      status.className = 'status err';
      sendBtn.disabled = false;
      input.disabled = false;
      input.focus();
    }
  };
  sendBtn.onclick = submit;

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
    if (e.key === 'Escape') window.quick.close(item.id);
  });
  input.addEventListener('input', () => {
    drafts.set(item.id, input.value);
    if (input.value.trim()) window.quick.typing(item.id);
    else window.quick.idle(item.id);
  });
  // Campo em foco segura o card mesmo com o texto ainda vazio: o usuario acabou
  // de clicar para responder e o card sumir na mao dele e o pior dos mundos.
  input.addEventListener('focus', () => window.quick.hold(item.id, 'focus', true));
  input.addEventListener('blur', () => window.quick.hold(item.id, 'focus', false));

  // Selo da conta sobre a foto do contato: com varias contas conectadas, e ele
  // que responde "chegou em qual numero?" sem ocupar uma linha inteira.
  const accountBadge = item.accountName
    ? el('span', {
      class: 'acc-badge', title: item.accountName,
      style: item.accountColor ? `--acc:${item.accountColor}` : ''
    }, [
      item.accountAvatar
        ? el('img', { src: item.accountAvatar, alt: '' })
        : el('i', {}, [String(item.accountName).trim().slice(0, 1).toUpperCase()])
    ])
    : null;

  const avatar = el('div', { class: 'avatar' }, [
    item.avatar
      ? el('img', { src: item.avatar, alt: '' })
      : el('span', { html: item.isGroup ? ICON.group : ICON.person }),
    accountBadge
  ]);

  const parts = [];
  if (item.unread > 1) parts.push(tr('quickReply.messages', { count: item.unread }));
  else if (item.isGroup) parts.push(tr('quickReply.group'));
  if (item.accountName) parts.push(item.accountName);
  const sub = parts.join(' · ');
  const messages = (Array.isArray(item.messages) && item.messages.length ? item.messages : [item])
    .map((message) => el('div', { class: 'bubble' + (message.thumb ? ' has-thumb' : '') }, [
      message.thumb ? el('img', { class: 'thumb', src: message.thumb, alt: '' }) : null,
      message.body ? el('p', { class: 'body' }, [message.body]) : null,
      message.body ? el('time', { class: 'bubble-time' }, [formatTime(message.time)]) : null
    ]));

  const node = el('div', { class: 'card', 'data-id': item.id }, [
    el('header', {}, [
      avatar,
      el('div', { class: 'head-text' }, [
        el('b', {}, [item.title]),
        sub ? el('span', { class: 'sub' }, [sub]) : null
      ]),
      el('button', {
        class: 'icon-btn', title: tr('quickReply.muteConversation'), html: ICON.mute, type: 'button',
        onclick: () => {
          emojiPanel.classList.remove('open');
          mutePanel.classList.toggle('open');
          reportHeight();
        }
      }),
      el('button', {
        class: 'icon-btn', title: tr('quickReply.dismiss'), html: ICON.close, type: 'button',
        onclick: () => window.quick.close(item.id)
      })
    ]),
    // Cada mensagem da mesma conversa recebe seu proprio balão.
    el('div', { class: 'messages' }, messages),
    mutePanel,
    el('div', { class: 'row' }, [
      el('button', {
        class: 'icon-btn', title: 'Emoji', html: ICON.emoji, type: 'button',
        onclick: () => {
          mutePanel.classList.remove('open');
          emojiPanel.classList.toggle('open');
          reportHeight();
          if (emojiPanel.classList.contains('open')) window.quick.typing(item.id);
        }
      }),
      input,
      sendBtn
    ]),
    emojiPanel,
    el('div', { class: 'row foot' }, [
      el('button', { class: 'link', type: 'button', onclick: () => window.quick.openChat(item.id) }, [tr('quickReply.openConversation')]),
      status
    ])
  ]);

  // Mouse em cima segura o card: ler a mensagem inteira nao pode competir com
  // o cronometro de fechamento.
  node.addEventListener('mouseenter', () => window.quick.hold(item.id, 'hover', true));
  node.addEventListener('mouseleave', () => window.quick.hold(item.id, 'hover', false));
  return node;
}

/** Card que contem o elemento focado, se houver (activeElement pode ser null). */
function inCard(node) {
  return node && typeof node.closest === 'function' ? node.closest('.card') : null;
}

/**
 * Atualiza no lugar o que muda quando chega mensagem nova: os balões e a linha
 * de apoio. O resto do card (campo, rascunho, painel de emoji) fica intacto.
 */
function refreshCard(node, item) {
  const list = node.querySelector('.messages');
  if (list) {
    list.innerHTML = '';
    for (const message of (Array.isArray(item.messages) && item.messages.length ? item.messages : [item])) {
      list.appendChild(el('div', { class: 'bubble' + (message.thumb ? ' has-thumb' : '') }, [
        message.thumb ? el('img', { class: 'thumb', src: message.thumb, alt: '' }) : null,
        message.body ? el('p', { class: 'body' }, [message.body]) : null,
        message.body ? el('time', { class: 'bubble-time' }, [formatTime(message.time)]) : null
      ]));
    }
  }
  const title = node.querySelector('.head-text b');
  if (title) title.textContent = item.title;
  const parts = [];
  if (item.unread > 1) parts.push(tr('quickReply.messages', { count: item.unread }));
  else if (item.isGroup) parts.push(tr('quickReply.group'));
  if (item.accountName) parts.push(item.accountName);
  let sub = node.querySelector('.head-text .sub');
  if (parts.length && !sub) {
    sub = el('span', { class: 'sub' });
    node.querySelector('.head-text').appendChild(sub);
  }
  if (sub) sub.textContent = parts.join(' · ');
}

function render() {
  const focused = inCard(document.activeElement);
  const focusedId = focused ? focused.dataset.id : '';

  // Card em uso (foco ou rascunho) nao e reconstruido: refazer o DOM no meio da
  // digitacao fechava o seletor de emoji, perdia a posicao do cursor e fazia o
  // cartao pular quando a pessoa mandava outra mensagem.
  const busy = new Map();
  for (const node of Array.from(stack.children)) {
    const id = node.dataset.id;
    if (!id) continue;
    if (id === focusedId || (drafts.get(id) || '').trim()) busy.set(id, node);
  }

  stack.innerHTML = '';
  for (const it of items) {
    const kept = busy.get(it.id);
    if (kept) { refreshCard(kept, it); stack.appendChild(kept); }
    else stack.appendChild(card(it));
  }

  // Limpa rascunhos de cards que sairam da pilha
  const live = new Set(items.map((i) => i.id));
  for (const id of Array.from(drafts.keys())) if (!live.has(id)) drafts.delete(id);

  if (focusedId) {
    const again = stack.querySelector(`.card[data-id="${focusedId}"] .reply`);
    if (again) {
      again.focus();
      const len = again.value.length;
      again.selectionStart = again.selectionEnd = len;
    }
  }
  reportHeight();
}

function reportHeight() {
  // +12 do padding vertical do #stack
  window.quick.resize(stack.scrollHeight + 12);
}

window.quick.onRender((payload) => {
  const typingHere = inCard(document.activeElement);
  items = (payload && payload.items) || [];
  render();
  // So puxa o foco se o usuario nao estiver escrevendo em outro card
  const last = stack.lastElementChild;
  const inp = last && last.querySelector('.reply');
  if (inp && !typingHere) setTimeout(() => inp.focus(), 60);
});

window.addEventListener('resize', reportHeight);
