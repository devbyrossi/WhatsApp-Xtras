/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// Features de aparencia, privacidade, notificacoes e produtividade.
// ---------------------------------------------------------------------------
const F = WXtra.features = {};
const GITHUB_URL = 'https://github.com/devbyrossi';

// =========================================================== aparencia / tema
F.applyAppearance = function () {
  const s = WXtra.settings();
  const html = document.documentElement;
  const body = document.body;

  html.style.setProperty('--wx-accent', s.accentColor || '#25D366');

  // Tema OLED / claro
  let themeStyle = document.getElementById('wxtra-theme');
  if (!themeStyle) {
    themeStyle = U.el('style', { id: 'wxtra-theme' });
    document.head.appendChild(themeStyle);
  }
  let css = '';

  if (s.theme === 'oled') {
    css += `body{--wds-cool-gray-100:#000;} #app .two,#app ._aigw,header,footer,#pane-side,#main{background-color:#000!important}
      #main .copyable-area{background-image:none!important;background:#000!important}
      [data-testid="conversation-panel-messages"]{background:#000!important}
      .message-in>div{background:#0d1418!important}.message-out>div{background:#0b3d2e!important}`;
  }
  if (s.accentColor && s.accentColor !== '#25D366') {
    css += `\n:root{--wds-primary-strong:${s.accentColor};--intense-green:${s.accentColor}}
      .message-out>div{background-color:${hexAlpha(s.accentColor, .22)}!important}
      [data-icon="send"],[data-icon="ptt"]{color:${s.accentColor}!important}`;
  }
  if (s.fontFamily) css += `\n#app,#app *{font-family:${s.fontFamily},Segoe UI,Helvetica,Arial,sans-serif!important}`;
  if (s.fontScale && s.fontScale !== 1) css += `\n#main .copyable-text,#main [data-pre-plain-text]{font-size:${(14.2 * s.fontScale).toFixed(1)}px!important}`;
  if (s.wallpaper) {
    css += `\n#main .copyable-area::before,[data-testid="conversation-panel-messages"]::before{
      content:'';position:absolute;inset:0;background-image:url("${s.wallpaper}");background-size:cover;background-position:center;
      opacity:${s.wallpaperOpacity != null ? s.wallpaperOpacity : .4};pointer-events:none;z-index:0}`;
  }
  if (s.customCss) css += '\n/* custom */\n' + s.customCss;
  themeStyle.textContent = css;

  body.classList.toggle('wx-compact', !!s.compactMode);
  body.classList.toggle('wx-rounded', !!s.roundedBubbles);
  body.classList.toggle('wx-hide-ads', s.hideAdsAndBanners !== false);
  html.classList.toggle('wx-light', s.theme === 'light');
};

// =========================================================== marca em drawers
/** Troca somente o wordmark nativo no titulo dos drawers do WhatsApp. */
F.brandDrawerTitles = function () {
  document.querySelectorAll('[data-testid="drawer-title-body"] [data-testid="wa-wordmark"]')
    .forEach((mark) => {
      if (mark.dataset.wxtraWordmark === '1') return;
      mark.replaceChildren(document.createTextNode('WhatsApp Xtra'));
      mark.dataset.wxtraWordmark = '1';
      mark.setAttribute('aria-label', 'WhatsApp Xtra');
      mark.removeAttribute('data-icon');
      mark.classList.add('wx-drawer-wordmark');
    });
};

F.initDrawerBrandWatch = function () {
  if (F._drawerBrandWatchStarted) return;
  F._drawerBrandWatchStarted = true;
  const brand = U.throttle(() => F.brandDrawerTitles(), 80);
  U.observe(document.body, brand);
  brand();
};

function hexAlpha(hex, a) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// =========================================================== privacidade
/**
 * O desfoque e aplicado marcando os nos diretamente, porque as classes de
 * estilo do WhatsApp sao hashes que mudam a cada build. Os ganchos usados aqui
 * (#main, #pane-side, [data-id], role="listitem"/"row") sao estruturais.
 */
F.chatRows = function () {
  const side = document.querySelector('#pane-side') || document.querySelector('[aria-label][role="grid"]');
  if (!side) return [];
  let rows = Array.from(side.querySelectorAll('[role="listitem"]'));
  if (!rows.length) rows = Array.from(side.querySelectorAll('[role="row"]'));
  if (!rows.length) rows = Array.from(side.querySelectorAll('[role="gridcell"]'));
  return rows;
};

F._privacyLogged = false;

F.privacyScan = function () {
  const s = WXtra.settings();
  // Ligar uma opcao borra na hora. Alem disso, perder o foco borra tudo.
  const auto = !!s.blurWhenUnfocused && !WXtra.state.windowFocused;
  const blurMsg = !!s.blurMessages || auto;
  const blurRow = !!s.blurChatList || auto;
  const blurAv = !!s.blurAvatars || auto;

  const msgs = Array.from(document.querySelectorAll('#main [data-id]'));
  for (const n of msgs) n.classList.toggle('wx-b-msg', blurMsg);

  const rows = F.chatRows();
  const hideNames = !!s.hideChatNames;
  for (const n of rows) {
    n.classList.toggle('wx-b-row', blurRow);
    // O nome e o primeiro span de texto da linha; a previa da mensagem vem
    // depois. Marcar so ele evita esconder a conversa inteira.
    const nameEl = n.querySelector('span[dir="auto"], span[title]');
    if (nameEl) nameEl.classList.toggle('wx-hide-name', hideNames);
  }

  const avatars = Array.from(document.querySelectorAll('#pane-side img, #main header img'));
  for (const n of avatars) n.classList.toggle('wx-b-av', blurAv);

  // Confirma uma vez que os seletores estao encontrando os elementos certos
  if (!F._privacyLogged && (msgs.length || rows.length)) {
    F._privacyLogged = true;
    console.log(`[WA X] privacidade pronta: ${msgs.length} mensagens, ${rows.length} conversas, ${avatars.length} fotos`);
  }
};

F.applyPrivacy = function () {
  F.privacyScan();
  WA.setGhostRead(!!WXtra.settings().ghostRead);
};

// =========================================================== espiada
/**
 * Liga/desliga a espiada. E de proposito momentanea: vive so na memoria da
 * pagina, nunca vai para o store e cai ao recarregar. Assim nao fica ligada
 * por dias sem o usuario perceber, ao contrario do modo fantasma.
 */
F.togglePeek = function (force, opts) {
  const on = force === undefined ? !WA.peek : !!force;
  if (on && !WA.setPeek(true)) {
    UI.toast('Espiada indisponivel nesta versao do WhatsApp Web', 'err', 5000);
    return false;
  }

  if (on) {
    UI.setPeekIndicator(true);
    NAV.refresh();
    UI.toast('Espiada ligada: leia a vontade, nada e confirmado ainda');
    return true;
  }

  // Desligar antes de liberar: com a espiada ligada o proprio wrapper
  // represaria de novo as confirmacoes que estamos tentando enviar.
  WA.setPeek(false);
  UI.setPeekIndicator(false);
  NAV.refresh();

  const pending = WA.peekPendingCount();
  if (opts && opts.discard) {
    WA.clearPeek();
    UI.toast(pending
      ? `Espiada encerrada: ${pending} conversa(s) seguem sem confirmacao`
      : 'Espiada desligada');
    return true;
  }
  if (!pending) { UI.toast('Espiada desligada'); return true; }
  WA.flushPeek().then((n) => {
    UI.toast(`Espiada encerrada: ${n} conversa(s) marcada(s) como lida(s) agora`);
  });
  return true;
};

/** Reaplica quando o WhatsApp renderiza conteudo novo. */
F.initPrivacyWatch = function () {
  const scan = U.throttle(() => F.privacyScan(), 400);
  U.observe(document.body, scan);
  U.every(scan, 2000);
  scan();
};

// =========================================================== bloqueio por PIN
F.lockScreen = null;

F.lock = function () {
  const s = WXtra.settings();
  if (F.lockScreen) return;
  WXtra.state.locked = true;

  const input = U.el('input', {
    class: 'wx-input', type: 'password', maxlength: '12',
    placeholder: '••••', autocomplete: 'off'
  });
  const err = U.el('div', { class: 'wx-muted', style: { marginTop: '10px', color: 'var(--wx-danger)' } });

  const tryUnlock = async () => {
    const r = s.lockPinSet ? await WXtra.invoke('lock:verify', input.value) : { ok: true };
    if (r && r.ok) {
      F.unlock();
    } else {
      err.textContent = (r && r.error) || WXtra.ts('PIN incorreto');
      input.value = '';
      input.style.animation = 'none';
      requestAnimationFrame(() => { input.style.animation = 'wxIn .2s'; });
    }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });

  F.lockScreen = U.el('div', { class: 'wx-lock' }, [
    U.el('div', { class: 'box' }, [
      U.el('div', { style: { fontSize: '40px', marginBottom: '10px' } }, ['🔒']),
      U.el('h2', {}, ['WhatsApp Xtra bloqueado']),
      U.el('div', { class: 'wx-muted' }, [s.lockPinSet ? 'Digite seu PIN para continuar' : 'Nenhum PIN definido - pressione Enter']),
      input, err
    ])
  ]);
  UI.root.appendChild(F.lockScreen);
  setTimeout(() => input.focus(), 80);
};

F.unlock = function () {
  if (F.lockScreen) { F.lockScreen.remove(); F.lockScreen = null; }
  WXtra.state.locked = false;
  F.resetIdle();
};

F._idleTimer = null;
F.resetIdle = function () {
  clearTimeout(F._idleTimer);
  const s = WXtra.settings();
  if (!s.lockEnabled || !s.lockAfterMinutes) return;
  F._idleTimer = setTimeout(() => { if (!WXtra.state.locked) F.lock(); }, s.lockAfterMinutes * 60000);
};

F.initIdleWatch = function () {
  ['mousemove', 'keydown', 'click', 'wheel'].forEach((ev) => {
    document.addEventListener(ev, U.throttle(() => { if (!WXtra.state.locked) F.resetIdle(); }, 5000), true);
  });
  F.resetIdle();
};

// =========================================================== notificacoes
/**
 * Suprime as notificacoes nativas da pagina. Quem notifica e o processo
 * principal, a partir dos eventos do WPP (que trazem chatId, nome e mudo) —
 * assim conseguimos som por contato e clique que abre a conversa certa.
 */
F.initNotifications = function () {
  const Native = window.Notification;
  if (!Native || Native.__wxtra) return;

  function Patched(title, options) {
    const opts = options || {};
    // Fallback: sem WPP, a unica fonte de notificacao e esta
    if (!WA.hasWPP()) F.notify({ title, body: opts.body || '', chatId: opts.tag || null });
    return {
      close() {}, addEventListener() {}, removeEventListener() {},
      onclick: null, onclose: null, onerror: null, onshow: null
    };
  }
  Patched.permission = 'granted';
  Patched.requestPermission = (cb) => { if (cb) cb('granted'); return Promise.resolve('granted'); };
  Patched.__wxtra = true;
  Patched.prototype = Native.prototype;

  try { window.Notification = Patched; } catch (_) {}
};

/** Monta e envia uma notificacao ao processo principal. */
F.notify = function ({ title, body, chatId, soundChatIds, chatMuted, isGroup, avatar, avatarUrl, thumb, time }) {
  const s = WXtra.settings();
  const text = `${title || ''} ${body || ''}`.toLowerCase();
  const keyword = (s.keywordAlerts || []).find((k) => k && text.includes(String(k).toLowerCase())) || null;

  WXtra.send('wa:notification', {
    title, body, chatId, chatMuted: !!chatMuted, isGroup: !!isGroup, keyword,
    // Mantemos os IDs que o WhatsApp forneceu para a mesma conversa. Em
    // particular, uma conversa pode alternar entre @lid e @c.us; o som do
    // contato deve acompanhar a conversa, nao o formato do identificador.
    soundChatIds: Array.from(new Set((soundChatIds || [chatId]).filter(Boolean))),
    avatar: avatar || '', avatarUrl: avatarUrl || (avatar ? '' : WA.profilePicUrl(chatId)),
    thumb: thumb || '', time: Number(time) || Date.now()
  });

  if (keyword) UI.toast(`Palavra-chave "${keyword}" em ${title}`, 'warn', 6000);
};

/** Notificacoes ricas a partir dos eventos do WPP. */
F.initWppNotifications = function () {
  if (!WA.hasWPP()) return;
  const TYPE_LABEL = {
    image: '📷 Foto', video: '🎥 Video', audio: '🎵 Audio', ptt: '🎤 Audio',
    document: '📄 Documento', sticker: '🏷 Figurinha', location: '📍 Localizacao',
    vcard: '👤 Contato', poll_creation: '📊 Enquete'
  };

  WA.onEvent('chat.new_message', async (msg) => {
    try {
      if (!msg || (msg.id && msg.id.fromMe)) return;
      const incomingChatId = idOf(msg.from) || idOf(msg.chatId);
      if (!isRealChat(incomingChatId)) return;

      // O evento pode trazer o identificador LID enquanto a conversa aberta
      // (e, portanto, o som configurado) usa o ID canonico do ChatStore.
      // Sempre que o store o conhecer, usamos o mesmo ID para popup, som e
      // abertura da conversa.
      let chatId = incomingChatId;
      let chatName = msg.notifyName || '';
      let muted = false;
      try {
        const chat = (WA.store('ChatStore') || {}).get(incomingChatId);
        if (chat) {
          chatId = idOf(chat.id) || incomingChatId;
          chatName = chat.name || chat.formattedTitle || chatName;
          // WA.isMuted tambem cobre o silencio com prazo (mute.expiration).
          // Olhar so `mute.isMuted` deixava passar conversas silenciadas.
          muted = WA.isMuted(chat);
        }
      } catch (_) {}
      if (WXtra.state.windowFocused && WA.getActiveChatIdDom() === chatId) return; // ja esta olhando

      const isGroup = chatId.includes('@g.us');

      // Foto e miniatura sao opcionais. Nunca podem travar a notificacao: em
      // algumas conversas o WhatsApp deixa a consulta de foto pendurada e,
      // antes disso, o aviso e o som simplesmente nao eram disparados.
      const within = (task, ms) => Promise.race([
        Promise.resolve().then(task).catch(() => ''),
        new Promise((resolve) => setTimeout(() => resolve(''), ms))
      ]);
      const [avatarUrl, thumb, phone] = await Promise.all([
        within(() => WA.profilePicUrlAsync(chatId), 900),
        within(() => WA.getThumb(idOf(msg.id), msg.type), 700),
        isGroup ? Promise.resolve('') : within(() => WA.getPhoneNumber(chatId), 400)
      ]);
      const soundChatIds = [incomingChatId, chatId];
      if (phone) soundChatIds.push(phone + '@c.us', phone + '@s.whatsapp.net');

      const senderName = isGroup ? WA.authorName(idOf(msg.author), msg.notifyName || '') : '';
      const label = TYPE_LABEL[msg.type];
      const body = (label ? label + (msg.caption ? ': ' + msg.caption : '') : (msg.body || ''));

      F.notify({
        title: chatName || String(chatId).split('@')[0],
        body: (senderName ? senderName + ': ' : '') + body,
        chatId, soundChatIds, chatMuted: muted, isGroup, avatarUrl, thumb,
        time: Number(msg.timestamp) ? Number(msg.timestamp) * 1000 : Date.now()
      });
    } catch (err) { console.warn('[WA X] notify', err); }
  });
};

function idOf(v) {
  if (!v) return '';
  return typeof v === 'string' ? v : (v._serialized || String(v));
}
WXtra.idOf = idOf;

F.initBadge = function () {
  const push = U.throttle(() => {
    try { WXtra.send('wa:badge', WA.totalUnread()); } catch (_) {}
  }, 2500);
  U.every(push, 5000);
  const side = document.querySelector('#pane-side');
  if (side) U.observe(side, push);
  push();
};

/**
 * Conversa de verdade? Status ("recados") e Canais (`@newsletter`) chegam pelos
 * mesmos eventos das conversas, mas nao aparecem na lista nem tem resposta —
 * avisar sobre eles gera notificacao de algo que o usuario nao acha no app.
 */
function isRealChat(id) {
  const v = String(id || '');
  return !!v && !v.includes('status@broadcast') && !v.endsWith('@newsletter');
}

// =========================================================== som nativo do WhatsApp
/**
 * O WhatsApp toca o proprio bipe de mensagem nova, ignorando o som por contato
 * e os padroes do Xtra. Resultado: as vezes saia o som deles, as vezes o nosso.
 *
 * O aviso deles e um HTMLAudioElement solto — criado fora do DOM e tocado sem
 * nenhum clique. E isso que separa o bipe do resto: audio de mensagem de voz e
 * video sempre nascem de um gesto do usuario, e toque de chamada e `loop`.
 * Sem gesto + fora do DOM + sem loop = aviso deles, e nao toca.
 */
const ALERT_SRC = /(^|\/)(notification|incoming|outgoing|message|chime|alert|beep|ding|sound)[\w-]*\.(mp3|wav|ogg|m4a)/i;

F.isNativeAlertSound = function (el) {
  try {
    if (!el || el.tagName !== 'AUDIO') return false;
    if (el.loop) return false;                        // toque de chamada
    if (F._pendingAudioVolume) return false;          // clique no play da bolha
    if (Date.now() - (F._lastGesture || 0) < 2000) return false;
    if (el.duration && el.duration > 6) return false; // audio longo nao e bipe

    // Fora do DOM ja basta; o nome do arquivo cobre builds que montam o
    // elemento na pagina, onde a primeira regra nao pegaria.
    const src = String(el.currentSrc || el.src || '');
    if (el.isConnected && !ALERT_SRC.test(src)) return false;

    F._nativeSoundsBlocked = (F._nativeSoundsBlocked || 0) + 1;
    if (F._nativeSoundsBlocked === 1) console.log('[WA X] som nativo do WhatsApp bloqueado');
    return true;
  } catch (_) { return false; }
};

/** Marca o ultimo gesto real do usuario; sintetico nao conta. */
F.initGestureClock = function () {
  if (F._gestureBound) return;
  F._gestureBound = true;
  const mark = (e) => { if (e.isTrusted) F._lastGesture = Date.now(); };
  for (const evt of ['pointerdown', 'keydown', 'touchstart']) {
    document.addEventListener(evt, mark, true);
  }
};

// =========================================================== volume por audio
/**
 * O WhatsApp usa um player proprio e nao expoe o volume na bolha. Cada audio
 * ainda possui um HTMLAudioElement; adicionamos um controle ao lado dele, sem
 * alterar o volume dos demais audios ou a configuracao de notificacoes.
 */
F.initAudioVolumeControls = function () {
  // O <audio> pode ficar fora da mensagem (ou so ser criado apos Play). Por
  // isso procuramos primeiro o player que o usuario enxerga, dentro da bolha.
  const findPlayer = (message) => Array.from(message.querySelectorAll(
    'span[aria-label],button[aria-label],[role="slider"][aria-label]'
  )).find((node) => WXtra.matchesNative(node.getAttribute('aria-label'), 'voiceMessage'));

  // O elemento de midia usado pelo WhatsApp pode ser criado desconectado do
  // DOM. Interceptar play() e a forma confiavel de descobrir qual audio a
  // bolha acabou de iniciar.
  if (!F._audioPlayPatched) {
    F._audioPlayPatched = true;
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (F.isNativeAlertSound(this)) return Promise.resolve();
      const pending = F._pendingAudioVolume;
      if (pending) {
        pending.audio = this;
        try {
          this.volume = Math.max(0.05, pending.volume);
          this.muted = false;
        } catch (_) {}
        if (pending.sync) pending.sync();
        setTimeout(() => {
          if (F._pendingAudioVolume === pending) F._pendingAudioVolume = null;
        }, 500);
      }
      return nativePlay.apply(this, args);
    };
  }
  if (!F._audioVolumeCloseBound) {
    F._audioVolumeCloseBound = true;
    document.addEventListener('pointerdown', (event) => {
      document.querySelectorAll('.wx-audio-volume.open').forEach((control) => {
        if (!control.contains(event.target)) control.classList.remove('open');
      });
    });
  }

  const speakerIcon = (muted) => muted
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4m12.5 3 3 3m0-3-3 3"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4m3.5-1.5a6 6 0 0 1 0 9m2.5-12a10 10 0 0 1 0 15"/></svg>';

  // O controle mora dentro da propria bolha (position:absolute), nao em um
  // portal fixo no #wxtra-root. Assim ele rola junto com a conversa, e recortado
  // pela lista de mensagens e — principalmente — respeita a ordem natural de
  // camadas: cabecalho, compositor, drawers e o visualizador de imagem/PDF ficam
  // por cima dele sem precisar de nenhuma deteccao.
  const entries = F._audioVolumeEntries || (F._audioVolumeEntries = new Map());

  // O React remonta bolhas virtualizadas e leva junto o no injetado; a varredura
  // periodica devolve o controle para a bolha e limpa o que saiu do DOM.
  // Enviada ou recebida: as classes do WhatsApp sao ofuscadas e os data-testid
  // sumiram, entao vale o alinhamento — a bolha de saida encosta na direita da
  // linha. O controle fica sempre do lado do avatar: direita nas recebidas,
  // esquerda nas enviadas.
  const sideOf = (message, bubble) => {
    const row = message.getBoundingClientRect();
    const box = bubble.getBoundingClientRect();
    if (!row.width || !box.width) return null;
    return (row.right - box.right) < (box.left - row.left) ? 'out' : 'in';
  };
  const applySide = (entry) => {
    const side = sideOf(entry.message, entry.bubble);
    if (!side || side === entry.side) return;
    entry.side = side;
    entry.control.classList.toggle('wx-audio-volume-out', side === 'out');
    entry.control.classList.toggle('wx-audio-volume-in', side === 'in');
  };

  const mount = (bubble, control) => {
    if (getComputedStyle(bubble).position === 'static') bubble.style.position = 'relative';
    // O conteudo da bolha usa z-index 200; o controle precisa passar disso. O
    // `isolation` cria um contexto de empilhamento na propria bolha, entao esse
    // z-index alto e local e nunca escapa por cima de header, compositor ou do
    // visualizador de imagem/PDF.
    if (bubble.style.isolation !== 'isolate') bubble.style.isolation = 'isolate';
    if (control.parentElement !== bubble) bubble.appendChild(control);
  };
  const refresh = () => {
    for (const [message, entry] of entries) {
      if (!message.isConnected || !entry.bubble.isConnected) {
        entry.control.remove();
        entries.delete(message);
        continue;
      }
      mount(entry.bubble, entry.control);
      applySide(entry);
    }
  };

  // Os data-testid antigos sumiram das versoes atuais e as classes sao
  // ofuscadas: a bolha e identificada pela geometria — o ancestral mais externo
  // do player que ainda e mais estreito que a linha da mensagem.
  const bubbleOf = (message, marker) => {
    const tagged = message.querySelector('[data-testid="msg-container"]');
    if (tagged) return tagged;
    const rowWidth = message.getBoundingClientRect().width;
    let found = null;
    for (let node = marker; node && node !== message; node = node.parentElement) {
      const width = node.getBoundingClientRect().width;
      if (width > 60 && width < rowWidth - 8) found = node;
    }
    return found || message;
  };

  const bind = (message) => {
    if (entries.has(message)) return;
    const marker = findPlayer(message);
    if (!marker) return;
    const bubble = bubbleOf(message, marker);
    const outgoing = sideOf(message, bubble) === 'out';

    const state = { volume: 1, audio: null };
    const input = U.el('input', { type: 'range', min: '0.05', max: '1', step: '0.05', value: '1' });
    const output = U.el('output', {}, ['100%']);
    // Sem atributo `title`: o tooltip nativo do Chromium fica acima ate dos
    // modais do Xtra. O aria-label preserva a descricao para acessibilidade.
    const button = U.el('button', {
      type: 'button', 'aria-label': 'Ajustar volume', html: speakerIcon(false)
    });
    const control = U.el('div', {
      class: 'wx-audio-volume ' + (outgoing ? 'wx-audio-volume-out' : 'wx-audio-volume-in')
    }, [button, input, output]);

    const sync = () => {
      state.volume = Math.max(0.05, Number(state.volume) || 0.05);
      const level = Math.round(state.volume * 100);
      input.value = String(state.volume);
      output.textContent = level + '%';
      button.innerHTML = speakerIcon(false);
    };
    const apply = () => {
      const audio = state.audio;
      if (!audio) return;
      audio.muted = false;
      audio.volume = Math.max(0.05, state.volume);
    };
    const attachAudio = (audio) => {
      if (!audio || audio === state.audio) return;
      state.audio = audio;
      audio.addEventListener('volumechange', () => {
        state.volume = Math.max(0.05, Number(audio.volume) || 0.05);
        if (audio.muted) audio.muted = false;
        sync();
      });
      apply();
    };
    const findAudio = () => {
      const local = message.querySelector('audio');
      if (local) return local;
      const all = Array.from(document.querySelectorAll('audio'));
      return all.find((audio) => !audio.paused) || all[0] || null;
    };
    state.sync = sync;
    const captureAudio = () => {
      F._pendingAudioVolume = state;
      // Cobre tanto players com <audio> no DOM quanto a criacao assincrona.
      [0, 60, 250].forEach((ms) => setTimeout(() => attachAudio(findAudio()), ms));
      setTimeout(() => {
        if (F._pendingAudioVolume === state) F._pendingAudioVolume = null;
      }, 1500);
    };

    const stop = (event) => event.stopPropagation();
    ['mousedown', 'click', 'pointerdown'].forEach((event) => control.addEventListener(event, stop));
    input.addEventListener('input', () => {
      state.volume = Math.max(0.05, Number(input.value));
      apply();
      sync();
    });
    button.addEventListener('click', () => {
      const shouldOpen = !control.classList.contains('open');
      document.querySelectorAll('.wx-audio-volume.open').forEach((other) => {
        if (other !== control) other.classList.remove('open');
      });
      control.classList.toggle('open', shouldOpen);
    });
    // Escuta a mensagem inteira porque o WhatsApp troca o botao Play/Pause
    // durante a reproducao, mas preserva o container virtualizado.
    message.addEventListener('click', captureAudio, true);
    mount(bubble, control);
    const entry = { message, bubble, control, side: outgoing ? 'out' : 'in' };
    entries.set(message, entry);
    applySide(entry);
    attachAudio(message.querySelector('audio'));
  };

  const scan = U.throttle(() => {
    document.querySelectorAll('#main [data-id]').forEach(bind);
    refresh();
  }, 350);
  U.observe(document.body, scan);
  scan();
};

// =========================================================== gravador de mensagens
/**
 * Registra toda mensagem que chega no banco local (processo principal).
 * A midia e baixada e guardada no disco enquanto a mensagem ainda existe —
 * depois que o remetente apaga, o download nao e mais possivel.
 */
F._recorded = 0;

/**
 * Eventos de sistema que o WhatsApp guarda junto das mensagens (entrou no
 * grupo, chamada perdida, placeholder de catalogo) nao servem para recuperar
 * conteudo apagado — e "revoked" ja e a propria mensagem apagada, sem corpo.
 */
const SKIP_TYPES = new Set([
  'gp2', 'call_log', 'revoked', 'biz_content_placeholder', 'notification',
  'notification_template', 'e2e_notification', 'protocol', 'groups_v4_invite',
  'broadcast_notification', 'payment', 'newsletter_admin_invite'
]);

function isRealMessage(type) {
  return !SKIP_TYPES.has(String(type || 'chat'));
}
WXtra.isRealMessage = isRealMessage;

F.initRecorder = function () {
  F.initDomRecorder(); // rede de seguranca, funciona mesmo sem wa-js
  if (!WA.hasWPP()) return;
  const MEDIA_TYPES = new Set(['image', 'video', 'audio', 'ptt', 'sticker', 'document']);
  const pendingMedia = new Set();

  /**
   * Grava uma mensagem no banco local. O id de saida do WhatsApp usa `to` em
   * vez de `from`, entao os dois entram no calculo da conversa — sem isso as
   * mensagens enviadas ficavam de fora e o relatorio de tempo de resposta nunca
   * fechava um par.
   */
  const record = (msg, origem) => {
    const s = WXtra.settings();
    if (!s.storeMessages) return null;
    const id = idOf(msg.id);
    if (!id || !isRealMessage(msg.type)) return null;
    const fromMe = !!(msg.id && msg.id.fromMe);
    const chatId = fromMe
      ? (idOf(msg.to) || idOf(msg.chatId) || idOf(msg.from))
      : (idOf(msg.from) || idOf(msg.chatId));
    // Status ("recados") somem por conta propria em 24h e nao tem conversa
    // para abrir: guardar isso so suja a lista de apagadas.
    if (!isRealChat(chatId)) return null;

    let chatName = '';
    try {
      const chat = (WA.store('ChatStore') || {}).get(chatId);
      chatName = (chat && (chat.name || chat.formattedTitle)) || msg.notifyName || '';
    } catch (_) { chatName = msg.notifyName || ''; }

    WXtra.send('db:put', {
      message: {
        id,
        chatId,
        chatName,
        author: idOf(msg.author) || idOf(msg.from),
        authorName: msg.notifyName || '',
        fromMe,
        isGroup: String(chatId).includes('@g.us'),
        body: msg.body || msg.caption || '',
        type: msg.type || 'chat',
        t: (msg.t ? msg.t * 1000 : Date.now())
      }
    });
    if (++F._recorded === 1) console.log(`[WA X] gravador ativo (${origem})`);
    return id;
  };

  // O `add` do MsgStore entrega as duas direcoes, inclusive conversas fechadas.
  // O banco ignora ids repetidos, entao conviver com o evento do wa-js e seguro.
  //
  // Mas o evento tambem dispara quando o WhatsApp CARREGA historico (rolar uma
  // conversa, sincronizar) — e isso enchia o banco de mensagens de anos atras,
  // bagunçando os relatorios. Aqui so entra o que e recente de fato; a
  // indexacao do historico continua sendo feita de proposito em outro ponto.
  // 3 dias cobre o prazo em que o WhatsApp ainda deixa apagar para todos; mensagem
  // que chegou com o app fechado entra aqui e nao se perde.
  const LIVE_WINDOW = 3 * 24 * 3600 * 1000;
  try {
    const MsgStore = WA.store('MsgStore');
    if (MsgStore && MsgStore.on && !F._msgStoreHooked) {
      F._msgStoreHooked = true;
      MsgStore.on('add', (msg) => {
        try {
          const when = msg && msg.t ? msg.t * 1000 : Date.now();
          if (Date.now() - when > LIVE_WINDOW) return; // carga de historico
          record(msg, 'MsgStore');
        } catch (_) {}
      });
    }
  } catch (_) {}

  WA.onEvent('chat.new_message', async (msg) => {
    const s = WXtra.settings();
    if (!s.storeMessages) return;
    try {
      const id = record(msg, 'evento wa-js');
      if (!id) return;

      if (s.storeMedia && MEDIA_TYPES.has(msg.type) && !pendingMedia.has(id)) {
        pendingMedia.add(id);
        // Comeca imediatamente e repete por alguns instantes enquanto o
        // WhatsApp termina o download interno. Isso reduz a janela em que uma
        // foto, video ou figurinha poderia ser apagada antes da copia local.
        F.captureMedia(id, msg).finally(() => pendingMedia.delete(id));
      }
    } catch (err) { console.warn('[WA X] recorder', err); }
  });
};

/**
 * Copia para o banco as mensagens que o WhatsApp ja tinha sincronizado.
 * Cobre o intervalo em que o app esteve fechado: se algo for apagado depois,
 * o texto ainda esta guardado. Midia nao entra aqui (seria pesado demais).
 */
F.backfill = async function (limit) {
  if (!WA.hasWPP() || !WXtra.settings().storeMessages) return 0;
  try {
    const models = await collectRecent(limit || 800);
    if (!models.length) { console.log('[WA X] historico inicial: nada para indexar'); return 0; }

    const recent = models
      .filter((m) => m && m.id && !m.isNotification && isRealMessage(m.type))
      .sort((a, b) => (b.t || 0) - (a.t || 0))
      .slice(0, limit || 800);

    let n = 0;
    const mediaQueue = [];
    const mediaTypes = new Set(['image', 'video', 'audio', 'ptt', 'sticker', 'document']);
    for (const m of recent) {
      const id = idOf(m.id);
      if (!id) continue;
      const chatId = idOf(m.from) || idOf(m.chatId);
      if (!isRealChat(chatId)) continue;
      let chatName = '';
      try {
        const chat = (WA.store('ChatStore') || {}).get(chatId);
        chatName = (chat && (chat.name || chat.formattedTitle)) || '';
      } catch (_) {}

      WXtra.send('db:put', {
        message: {
          id, chatId, chatName,
          author: idOf(m.author) || idOf(m.from),
          authorName: m.notifyName || '',
          fromMe: !!(m.id && m.id.fromMe),
          isGroup: String(chatId).includes('@g.us'),
          body: m.body || m.caption || '',
          type: m.type || 'chat',
          t: (m.t ? m.t * 1000 : Date.now())
        }
      });
      if (WXtra.settings().storeMedia && mediaTypes.has(m.type)) mediaQueue.push([id, m]);
      n++;
      if (n % 100 === 0) await U.sleep(30); // nao trava a UI
    }
    // Completa em segundo plano as midias recentes que sincronizaram enquanto
    // o app estava fechado. Consulta o banco antes para nao baixar novamente.
    if (mediaQueue.length) F.backfillMedia(mediaQueue);
    console.log(`[WA X] historico inicial: ${n} mensagens indexadas`);
    return n;
  } catch (err) {
    console.warn('[WA X] backfill falhou', err);
    return 0;
  }
};

F.backfillMedia = async function (items) {
  let saved = 0;
  for (const [id, msg] of items) {
    if (!WXtra.settings().storeMedia) break;
    try {
      const known = await WXtra.invoke('db:get', { msgId: id });
      if (known && known.ok && known.data && known.data.hasMedia) continue;
      if (await F.captureMedia(id, msg)) saved++;
    } catch (_) {}
    await U.sleep(120);
  }
  if (saved) console.log(`[WA X] backfill: ${saved} midias recentes arquivadas`);
};

/**
 * Junta as mensagens ja sincronizadas. Prefere o MsgStore interno (instantaneo)
 * e cai para a API publica por conversa quando ele ainda nao esta disponivel.
 */
/**
 * Gravador por DOM: le as mensagens conforme elas sao renderizadas na conversa
 * aberta. E menos completo que o evento do wa-js (so cobre chats abertos), mas
 * funciona mesmo quando o wa-js nao consegue se ligar aos modulos internos —
 * exatamente o caso em que o anti-revoke mais precisa de rede de seguranca.
 */
F.initDomRecorder = function () {
  const seen = new Set();
  const mediaSeen = new Set();

  const parse = (node) => {
    const raw = node.getAttribute('data-id') || '';
    // formato: <fromMe>_<chatId>_<msgId>[_<author>]
    const parts = raw.split('_');
    if (parts.length < 3) return null;
    const fromMe = parts[0] === 'true';
    const chatId = parts[1];
    const author = parts.length > 3 ? parts[parts.length - 1] : chatId;
    const id = raw;

    const pre = node.querySelector('[data-pre-plain-text]');
    const meta = pre ? (pre.getAttribute('data-pre-plain-text') || '') : '';
    const m = meta.match(/\[(.*?)\]\s*(.*?):\s*$/);
    const authorName = m ? m[2] : '';

    const bodyEl = node.querySelector('.selectable-text, [data-pre-plain-text] span.selectable-text');
    let body = bodyEl ? (bodyEl.innerText || '').trim() : '';

    let type = 'chat';
    if (node.querySelector('[data-icon="sticker"]')) type = 'sticker';
    else if (node.querySelector('video')) type = 'video';
    else if (node.querySelector('[data-icon="audio-play"],audio')) type = 'ptt';
    else if (node.querySelector('[data-icon="document"]')) type = 'document';
    else if (node.querySelector('img[src^="blob:"],img[src^="data:image"]')) type = 'image';
    if (!body && type === 'chat') return null; // nada util para guardar

    return { id, chatId, author, fromMe, authorName, body, type, t: whatsappMetaTimestamp(meta) || Date.now() };
  };

  const scan = U.throttle(() => {
    if (!WXtra.settings().storeMessages) return;
    const chatName = WA.getActiveChatNameDom();
    const nodes = U.$$('#main [data-id]');
    for (const n of nodes) {
      const raw = n.getAttribute('data-id');
      if (!raw || seen.has(raw)) continue;
      seen.add(raw);
      const rec = parse(n);
      if (!rec) continue;
      if (!isRealChat(rec.chatId)) continue;
      WXtra.send('db:put', {
        message: {
          id: rec.id,
          chatId: rec.chatId,
          chatName,
          author: rec.author,
          authorName: rec.authorName,
          fromMe: rec.fromMe,
          isGroup: String(rec.chatId).includes('@g.us'),
          body: rec.body,
          type: rec.type,
          t: rec.t
        }
      });
      if (WXtra.settings().storeMedia && ['image', 'video', 'sticker'].includes(rec.type)
          && !mediaSeen.has(rec.id)) {
        mediaSeen.add(rec.id);
        F.captureDomMedia(rec.id, rec.type, n).catch(() => {});
      }
      if (++F._recorded === 1) console.log('[WA X] gravador ativo (DOM)');
    }
    if (seen.size > 20000) seen.clear();
  }, 1200);

  U.observe(document.body, scan);
  U.every(scan, 5000);
  scan();
};

/** Rede de seguranca para builds em que o wa-js nao entrega a midia. Copia a
 * URL blob/data ja renderizada antes que o revoke a remova do DOM. */
F.captureDomMedia = async function (id, type, node) {
  const media = type === 'video'
    ? node.querySelector('video')
    : node.querySelector('img[src^="blob:"],img[src^="data:image"]');
  const src = media && (media.currentSrc || media.src);
  if (!src || (!src.startsWith('blob:') && !src.startsWith('data:'))) return false;
  try {
    const blob = await fetch(src).then((res) => res.blob());
    const maxBytes = (Number(WXtra.settings().mediaMaxMB) || 8) * 1024 * 1024;
    if (!blob || !blob.size || blob.size > maxBytes) return false;
    const mimetype = blob.type || (type === 'video' ? 'video/mp4' : type === 'sticker' ? 'image/webp' : 'image/jpeg');
    WXtra.send('db:media', {
      msgId: id,
      base64: await blobToBase64(blob),
      mimetype,
      ext: extFor(mimetype, {}),
      filename: ''
    });
    return true;
  } catch (_) {
    return false;
  }
};

/** Promise com prazo: nada aqui pode travar o boot indefinidamente. */
function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + label)), ms))
  ]);
}

async function collectRecent(limit) {
  // 1) Store global de mensagens, quando o wa-js consegue liga-lo
  const MsgStore = await WA.waitStore('MsgStore', 8000);
  if (MsgStore) {
    try {
      const arr = MsgStore.getModelsArray() || [];
      if (arr.length) { console.log(`[WA X] backfill: MsgStore com ${arr.length} mensagens`); return arr; }
    } catch (_) {}
  }

  // 2) Cada chat carrega a propria colecao de mensagens: e o caminho que
  //    funciona quando o MsgStore global nao esta exposto.
  const ChatStore = WA.store('ChatStore');
  if (ChatStore && ChatStore.getModelsArray) {
    try {
      const out = [];
      const chats = ChatStore.getModelsArray()
        .sort((a, b) => (b.t || 0) - (a.t || 0))
        .slice(0, 40);
      for (const c of chats) {
        const coll = c && c.msgs;
        const msgs = coll && coll.getModelsArray ? coll.getModelsArray()
          : (coll && coll.models) || [];
        if (msgs && msgs.length) out.push(...msgs);
        if (out.length >= limit) break;
      }
      if (out.length) {
        console.log(`[WA X] backfill: ${out.length} mensagens vindas de ${chats.length} conversas (ChatStore)`);
        return out;
      }
    } catch (err) {
      console.warn('[WA X] backfill: ChatStore falhou', err);
    }
  }

  // 3) API publica, como ultimo recurso
  const out = [];
  let chats = [];
  try {
    chats = await withTimeout(window.WPP.chat.list({ count: 20 }), 20000, 'chat.list');
  } catch (err) {
    console.warn('[WA X] backfill: ' + err.message);
    return out;
  }

  const perChat = Math.max(10, Math.floor(limit / Math.max(1, chats.length)));
  for (const c of chats) {
    const id = c && c.id && (c.id._serialized || String(c.id));
    if (!id) continue;
    try {
      const msgs = await withTimeout(
        window.WPP.chat.getMessages(id, { count: perChat, direction: 'before' }), 8000, 'getMessages'
      );
      if (msgs && msgs.length) out.push(...msgs);
    } catch (_) { /* conversa lenta ou sem historico local: segue */ }
    if (out.length >= limit) break;
  }
  console.log(`[WA X] backfill: ${out.length} mensagens vindas de ${chats.length} conversas (API)`);
  return out;
}

F.captureMedia = async function (id, msg) {
  const maxBytes = (Number(WXtra.settings().mediaMaxMB) || 8) * 1024 * 1024;
  const waits = [0, 600, 1500];
  for (const wait of waits) {
    if (wait) await U.sleep(wait);
    try {
      // A API do wa-js recebe a chave serializada, nao o modelo da mensagem.
      const blob = await window.WPP.chat.downloadMedia(id);
      if (!blob) continue;
      if (blob.size > maxBytes) return false;

      const base64 = await blobToBase64(blob);
      const mimetype = blob.type || msg.mimetype || 'application/octet-stream';
      WXtra.send('db:media', {
        msgId: id,
        base64,
        mimetype,
        ext: extFor(mimetype, msg),
        filename: msg.filename || ''
      });
      return true;
    } catch (_) {
      // O arquivo pode ainda estar sendo baixado; tenta novamente.
    }
  }
  return false;
};

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

function extFor(mime, msg) {
  if (msg && msg.filename && msg.filename.includes('.')) return msg.filename.split('.').pop().toLowerCase();
  const map = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
    'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a', 'application/pdf': 'pdf'
  };
  if (map[mime]) return map[mime];
  const sub = String(mime).split('/')[1] || 'bin';
  return sub.split(';')[0].replace(/[^\w]/g, '') || 'bin';
}

// =========================================================== anti-revoke
/**
 * Vigia de exclusoes no proprio MsgStore.
 *
 * O evento `chat.msg_revoke` do wa-js nem sempre dispara, e a varredura do DOM
 * so alcanca a conversa aberta — conversa fechada e grupo em segundo plano
 * ficavam de fora. Aqui a fonte e o store: quando o WhatsApp marca a mensagem
 * como `revoked`, o id continua o mesmo, entao a copia gravada antes ainda e
 * encontrada. Vale para qualquer conversa e para as duas direcoes, inclusive
 * exclusao feita no celular enquanto o app esta aberto.
 */
F.watchStoreRevokes = function () {
  if (F._storeRevokeHooked) return;
  const MsgStore = WA.store('MsgStore');
  if (!MsgStore || typeof MsgStore.on !== 'function') return;
  F._storeRevokeHooked = true;

  const seen = new Set();
  const handle = async (msg) => {
    try {
      if (!WXtra.settings().antiRevoke) return;
      if (!msg || msg.type !== 'revoked') return;

      const msgId = idOf(msg.id);
      if (!msgId || seen.has(msgId)) return;
      seen.add(msgId);

      const fromMe = !!(msg.id && msg.id.fromMe);
      const chatId = fromMe
        ? (idOf(msg.to) || idOf(msg.chatId) || idOf(msg.from))
        : (idOf(msg.from) || idOf(msg.chatId));
      if (!isRealChat(chatId)) return;

      let chatName = '';
      try {
        const chat = (WA.store('ChatStore') || {}).get(chatId);
        chatName = (chat && (chat.name || chat.formattedTitle)) || '';
      } catch (_) {}

      const r = await WXtra.invoke('db:mark-deleted', {
        msgId,
        extra: {
          chatId,
          chatName,
          fromMe,
          isGroup: String(chatId).includes('@g.us'),
          author: idOf(msg.author) || idOf(msg.from),
          deletedBy: fromMe ? 'eu' : (idOf(msg.author) || 'remetente')
        }
      });
      const rec = r && r.ok ? r.data : null;
      if (rec) F.markRevokedInDom(msgId, rec);
      F._storeRevokes = (F._storeRevokes || 0) + 1;
    } catch (_) {}
  };

  // Builds diferentes emitem eventos diferentes quando a mensagem vira
  // `revoked`; o filtro por tipo torna barato ouvir todos.
  for (const evt of ['change:type', 'change', 'add']) {
    try { MsgStore.on(evt, handle); } catch (_) {}
  }
};

F.initAntiRevoke = function () {
  if (!WA.hasWPP()) return;
  try { F.watchStoreRevokes(); } catch (_) {}
  try {
    WA.onEvent('chat.msg_revoke', async (ev) => {
      if (!WXtra.settings().antiRevoke) return;
      // refId e a mensagem original; id identifica somente o evento de revoke.
      const msgId = idOf(ev && ev.refId) || idOf(ev && ev.msgId) || idOf(ev && ev.id);
      const ref = ev && ev.refId;
      const chatId = idOf(ref && ref.remote) || idOf(ev && ev.from) || idOf(ev && ev.chatId) || idOf(ev && ev.to);
      if (!msgId) return;

      let chatName = '';
      try {
        const chat = (WA.store('ChatStore') || {}).get(chatId);
        chatName = (chat && (chat.name || chat.formattedTitle)) || '';
      } catch (_) {}

      const r = await WXtra.invoke('db:mark-deleted', {
        msgId,
        extra: {
          chatId,
          chatName,
          author: idOf(ev && ev.author),
          deletedBy: idOf(ev && ev.author) || 'remetente'
        }
      });

      const rec = r && r.ok ? r.data : null;
      const preview = rec && rec.recovered
        ? (rec.body || `[${rec.type}]`)
        : 'conteudo nao estava no historico';

      UI.toast(`🗑 Mensagem apagada — ${String(preview).slice(0, 70)}`, 'warn', 7000);
      F.markRevokedInDom(msgId, rec);
    });
  } catch (err) {
    console.warn('[WA X] anti-revoke indisponivel', err);
  }
};

/**
 * Exibe o conteudo recuperado dentro do proprio balao "Esta mensagem foi
 * apagada", na conversa. Nao depende de ter capturado o evento de revoke:
 * varre os baloes ja marcados como apagados e consulta o banco por id, entao
 * funciona tambem para mensagens apagadas antes de abrir a conversa.
 */
const isRevokeText = (text) => WXtra.matchesNative(text, 'deletedMessage');
// Quantas vezes reconsultamos o banco por um balao apagado antes de desistir.
// Com o scan a cada 3s, cobre ~30s de atraso entre receber e persistir.
const REVOKE_MAX_TRIES = 10;

function revokeIdTokens(id) {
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

function sameRevokeId(a, b) {
  const right = new Set(revokeIdTokens(b));
  return revokeIdTokens(a).some((token) => right.has(token));
}

function localDayKey(d) {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Converte o metadado nativo, por exemplo "[01:39, 15/08/2026] Nome:", no
 * horario original. O gravador DOM usa isto para nao substituir o horario da
 * mensagem pelo instante em que a conversa foi aberta. */
function whatsappMetaTimestamp(meta) {
  const source = String(meta || '');
  const time = source.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const date = source.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/);
  if (!time || !date) return 0;
  let year = Number(date[3]);
  if (year < 100) year += 2000;
  const parsed = new Date(year, Number(date[2]) - 1, Number(date[1]), Number(time[1]), Number(time[2]), 0, 0);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

function normalizedRevokeAuthor(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Metadados preservados pelo balao apagado. Data, direcao e autor evitam que
 * duas exclusoes proximas sejam trocadas entre si. */
function revokedBubbleMeta(node) {
  const pre = node.querySelector('[data-pre-plain-text]');
  const nativeMeta = pre ? pre.getAttribute('data-pre-plain-text') || '' : '';
  const source = nativeMeta || (node.innerText || '');
  const times = Array.from(source.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g));
  if (!times.length) return null;
  const time = times[times.length - 1];
  const timestamp = whatsappMetaTimestamp(nativeMeta);
  const rawId = node.getAttribute('data-id') || '';
  const idParts = rawId.split('_').filter(Boolean);
  const idDirection = rawId.match(/^(true|false)_/i);
  let fromMe = idDirection ? idDirection[1].toLowerCase() === 'true' : null;
  if (fromMe == null && node.closest('.message-out')) fromMe = true;
  if (fromMe == null && node.closest('.message-in')) fromMe = false;
  const authorMatch = nativeMeta.match(/\]\s*([^:]+):\s*$/);
  return {
    minute: Number(time[1]) * 60 + Number(time[2]),
    day: timestamp ? localDayKey(new Date(timestamp)) : '',
    fromMe,
    author: normalizedRevokeAuthor(authorMatch ? authorMatch[1] : ''),
    authorId: idParts.length > 3 && idParts[idParts.length - 1].includes('@')
      ? idParts[idParts.length - 1] : ''
  };
}

function deletedRecordMeta(rec) {
  const d = new Date(Number(rec && rec.t) || 0);
  return {
    minute: d.getHours() * 60 + d.getMinutes(),
    day: localDayKey(d),
    fromMe: typeof rec.fromMe === 'boolean' ? rec.fromMe : null,
    author: normalizedRevokeAuthor(rec.authorName),
    authorId: String(rec.author || ''),
    isGroup: !!rec.isGroup || String(rec.chatId || '').includes('@g.us')
  };
}

function compatibleDeletedRecord(nodeMeta, rec) {
  const recMeta = deletedRecordMeta(rec);
  if (!nodeMeta || nodeMeta.minute !== recMeta.minute) return false;
  if (nodeMeta.day && nodeMeta.day !== recMeta.day) return false;
  if (nodeMeta.fromMe != null && recMeta.fromMe != null && nodeMeta.fromMe !== recMeta.fromMe) return false;
  if (nodeMeta.authorId && recMeta.authorId && nodeMeta.authorId !== recMeta.authorId) return false;
  // Em conversa direta, o balão pode usar o nome salvo ("Mãe") enquanto o
  // evento traz o nome de perfil ("Edi"). Autor só diferencia participantes
  // em grupos e apenas quando o ID não está disponível nos dois lados.
  if (recMeta.isGroup && !nodeMeta.authorId && !recMeta.authorId
      && nodeMeta.author && recMeta.author && nodeMeta.author !== recMeta.author) return false;
  return true;
}

/** Faz o pareamento de uma vez, em ordem cronologica. Se quantidade ou
 * metadados nao fecharem, nao revela nada: e melhor manter "Mensagem apagada"
 * do que colocar texto, foto, video ou figurinha no balao errado. */
function matchDeletedBatch(nodes, items, usedIds) {
  const assignments = new Map();
  const remainingRecords = (items || [])
    .filter((rec) => rec && rec.id && (rec.body || rec.hasMedia) && !usedIds.has(rec.id));
  const entries = nodes.map((node, order) => ({ node, order, meta: revokedBubbleMeta(node) }))
    .filter((entry) => entry.meta);
  const assignedIds = new Set();

  // Primeiro, casos inequivocos (apenas um registro compativel).
  for (const entry of entries) {
    const candidates = remainingRecords.filter((rec) => !assignedIds.has(rec.id) && compatibleDeletedRecord(entry.meta, rec));
    if (candidates.length === 1) {
      assignments.set(entry.node, candidates[0]);
      assignedIds.add(candidates[0].id);
    }
  }

  // Depois, mensagens simultaneas: mesmo dia/minuto/direcao/autor sao ligadas
  // pela ordem dos baloes e pelo timestamp original, sem reutilizar registros.
  const groups = new Map();
  for (const entry of entries) {
    if (assignments.has(entry.node)) continue;
    const m = entry.meta;
    const key = `${m.day || '?'}|${m.minute}|${m.fromMe == null ? '?' : Number(m.fromMe)}|${m.authorId || '?'}|${m.author || '?'}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  for (const group of groups.values()) {
    const candidates = remainingRecords
      .filter((rec) => !assignedIds.has(rec.id) && group.every((entry) => compatibleDeletedRecord(entry.meta, rec)))
      .sort((a, b) => Number(a.t || 0) - Number(b.t || 0) || Number(a.seq || 0) - Number(b.seq || 0));
    if (candidates.length !== group.length) continue;
    // Sem segundos distintos nem sequencia persistida, a ordem seria um chute.
    const orderKeys = candidates.map((rec) => `${Number(rec.t || 0)}|${Number(rec.seq || 0)}`);
    if (group.length > 1 && new Set(orderKeys).size !== orderKeys.length) continue;
    group.sort((a, b) => a.order - b.order).forEach((entry, index) => {
      assignments.set(entry.node, candidates[index]);
      assignedIds.add(candidates[index].id);
    });
  }
  return assignments;
}

function isRevokedBubble(node) {
  if (node.querySelector('[data-icon="recalled"],[data-icon="msg-recalled"]')) return true;
  const t = (node.innerText || '').trim();
  return t.length < 90 && isRevokeText(t);
}

F.initRevokeScanner = function () {
  const scan = U.throttle(async () => {
    if (!WXtra.settings().antiRevoke || F._revokeScanBusy) return;
    F._revokeScanBusy = true;
    let checkingNodes = [];
    try {
      const nodes = Array.from(document.querySelectorAll('#main [data-id]'));
      const pending = nodes.filter((n) => {
      // 'done' e definitivo; 'checking' esta em andamento. 'miss' PODE ser
      // tentado de novo: a gravacao e assincrona e costuma chegar depois do
      // primeiro scan, entao desistir na primeira falha era o motivo de
      // mensagens apagadas nunca reaparecerem.
        const state = n.dataset.wxRevoked;
        if (state === 'done' || state === 'checking') return false;
        if (state === 'miss' && Number(n.dataset.wxRevokedTries || 0) >= REVOKE_MAX_TRIES) return false;
        return isRevokedBubble(n);
      });
      if (!pending.length) return;
      checkingNodes = pending;

      pending.forEach((n) => { n.dataset.wxRevoked = 'checking'; });
      const usedIds = new Set(nodes.map((n) => n.dataset.wxRecoveredId).filter(Boolean));
      const assignments = new Map();
      const unmatched = [];

      // IDs exatos/tokens originais sempre vencem qualquer heuristica visual.
      for (const n of pending) {
        const id = n.getAttribute('data-id');
        const result = await WXtra.invoke('db:get', { msgId: id });
        const rec = result && result.ok ? result.data : null;
        if (rec && (rec.body || rec.hasMedia) && !usedIds.has(rec.id)) {
          assignments.set(n, rec);
          usedIds.add(rec.id);
        } else {
          unmatched.push(n);
        }
      }

      // Alguns builds substituem totalmente o data-id no revoke. Fazemos uma
      // unica consulta e pareamos TODOS os baloes restantes como um lote.
      if (unmatched.length) {
        const active = await WA.getActiveChat();
        let usedNameFallback = false;
        let listed = active && active.id
          ? await WXtra.invoke('db:list-deleted', { chatId: active.id, limit: 500 })
          : null;
        if ((!listed || !listed.ok || !listed.data || !listed.data.items.length) && active && active.name) {
          usedNameFallback = true;
          listed = await WXtra.invoke('db:list-deleted', { query: active.name, limit: 500 });
        }
        let fallbackItems = listed && listed.ok && listed.data ? listed.data.items : [];
        // A busca textual e apenas uma ponte para IDs LID/canonico diferentes;
        // exige nome exato da conversa para nao misturar chats homonimos no texto.
        if (usedNameFallback && active && active.name) {
          const expected = normalizedRevokeAuthor(active.name);
          fallbackItems = fallbackItems.filter((rec) => normalizedRevokeAuthor(rec.chatName) === expected);
        }
        const fallback = matchDeletedBatch(unmatched, fallbackItems, usedIds);
        fallback.forEach((rec, node) => {
          assignments.set(node, rec);
          usedIds.add(rec.id);
        });
      }

      for (const n of pending) {
        let rec = assignments.get(n);
        const id = n.getAttribute('data-id');
        if (!rec || (!rec.body && !rec.hasMedia)) {
        // Sem conteudo guardado ainda: marca para nova tentativa nos proximos
        // scans, ate o teto. Assim o gravador tem tempo de persistir.
          const tries = Number(n.dataset.wxRevokedTries || 0) + 1;
          n.dataset.wxRevokedTries = String(tries);
          n.dataset.wxRevoked = 'miss';
          if (tries === REVOKE_MAX_TRIES) {
            // Sem copia no historico o conteudo nao volta, mas a exclusao em si
            // precisa entrar no registro — era por isso que mensagens apagadas
            // por mim sumiam sem deixar rastro nenhum.
            const meta = revokedBubbleMeta(n);
            const active = await WA.getActiveChat();
            await WXtra.invoke('db:mark-deleted', {
              msgId: id || `dom_${Date.now()}`,
              extra: {
                chatId: (active && active.id) || '',
                chatName: (active && active.name) || WA.getActiveChatNameDom() || '',
                fromMe: meta && meta.fromMe === true,
                deletedBy: meta && meta.fromMe === true ? 'eu' : 'remetente'
              }
            });
            console.warn(`[WA X] apagada sem conteudo no historico, registrada mesmo assim: ${id}`);
          }
          continue;
        }
        // Algumas versoes nao emitem chat.msg_revoke. Ao encontrar o balao
        // apagado, registra a exclusao usando a copia que ja estava no banco.
        if (!rec.deletedAt) {
          const marked = await WXtra.invoke('db:mark-deleted', {
            msgId: rec.id,
            extra: {
              chatId: rec.chatId || '',
              chatName: rec.chatName || WA.getActiveChatNameDom() || ''
            }
          });
          if (marked && marked.ok && marked.data) {
            rec = Object.assign({}, rec, { deletedAt: marked.data.deletedAt || Date.now() });
          }
        }
        n.dataset.wxRevoked = 'done';
        n.dataset.wxRecoveredId = rec.id;
        F.renderRevoked(n, rec);
      }
    } catch (err) {
      checkingNodes.forEach((n) => {
        if (n.dataset.wxRevoked === 'checking') delete n.dataset.wxRevoked;
      });
      console.warn('[WA X] varredura de apagadas falhou:', err && err.message ? err.message : err);
    } finally {
      F._revokeScanBusy = false;
    }
  }, 700);

  F.scanRevoked = scan;
  U.observe(document.body, scan);
  U.every(scan, 3000);
  scan();
};

/** Encontra a linha nativa que contem icone, "Mensagem apagada" e horario.
 * Inserir nela evita que o recuperado vire um segundo balao de largura fixa. */
function revokedNativeLine(node) {
  const marker = node.querySelector('[data-icon="recalled"],[data-icon="msg-recalled"]');
  let current = marker && marker.parentElement;
  while (current && current !== node) {
    const text = (current.innerText || '').trim();
    const rect = current.getBoundingClientRect();
    if (current.tagName === 'DIV' && isRevokeText(text) && text.length < 90 && rect.width < 650) return current;
    current = current.parentElement;
  }
  const candidates = Array.from(node.querySelectorAll('div'))
    .filter((el) => {
      const text = (el.innerText || '').trim();
      return text.length < 90 && isRevokeText(text);
    })
    .sort((a, b) => {
      const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
      return ar.width * ar.height - br.width * br.height;
    });
  if (candidates.length) return candidates[0];
  return Array.from(node.querySelectorAll('span'))
    .filter((el) => {
      const text = (el.innerText || '').trim();
      return text.length < 90 && isRevokeText(text);
    })[0] || null;
}

/** Insere o bloco de conteudo recuperado dentro do balao. */
F.renderRevoked = function (node, rec) {
  if (node.querySelector('.wx-revoked')) return;
  // Sem conteudo guardado nao ha o que recuperar: anunciar "conteudo
  // recuperado" com o bloco vazio e pior que nao mostrar nada. A exclusao segue
  // registrada no banco e aparece na lista de apagadas.
  if (!rec || (!rec.body && !rec.hasMedia)) return;

  const box = U.el('div', { class: 'wx-revoked' });
  box.appendChild(U.el('div', { class: 'wx-revoked-label' }, [
    U.el('span', { 'aria-hidden': 'true' }, ['↶']),
    U.el('span', {}, ['Conteúdo recuperado pelo WhatsApp Xtra']),
  ]));

  if (rec.body) box.appendChild(U.el('div', { class: 'wx-revoked-body' }, [rec.body]));

  if (rec.hasMedia) {
    const holder = U.el('div', { class: 'wx-revoked-media' });
    box.appendChild(holder);
    if (/^image\//.test(rec.mimetype || '') || rec.type === 'image' || rec.type === 'sticker') {
      WXtra.invoke('db:get-media', { msgId: rec.id }).then((res) => {
        if (res && res.ok && res.data) {
          holder.appendChild(U.el('img', {
            src: res.data.dataUrl,
            alt: rec.type === 'sticker' ? 'Figurinha recuperada' : 'Foto recuperada',
            onclick: () => T.viewDeletedMedia(rec.id)
          }));
        } else {
          holder.appendChild(U.el('span', { class: 'wx-muted' }, ['Mídia original não estava mais disponível']));
        }
      });
    } else {
      holder.appendChild(U.el('button', {
        class: 'wx-btn sm ghost',
        onclick: () => T.viewDeletedMedia(rec.id)
      }, [mediaLabel(rec.type) + ' — abrir']));
    }
  }

  const nativeLine = revokedNativeLine(node);
  if (nativeLine) {
    nativeLine.classList.add('wx-revoked-native-line');
    const warningCandidates = Array.from(nativeLine.querySelectorAll('span,div'))
      .filter((el) => {
        const text = (el.innerText || '').trim();
        return text.length < 55 && isRevokeText(text);
      })
      .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    const warning = warningCandidates.find((el) => !/\b([01]?\d|2[0-3]):[0-5]\d\b/.test(el.innerText || ''))
      || warningCandidates[0];
    if (warning) warning.classList.add('wx-revoked-warning');
    nativeLine.prepend(box);
  } else {
    // Fallback raro para uma estrutura nova do WhatsApp.
    const target = node.querySelector('.copyable-text') || node;
    target.appendChild(box);
  }
};

function mediaLabel(type) {
  return ({ image: '🖼 Foto', video: '🎥 Video', audio: '🎵 Audio', ptt: '🎤 Audio',
    sticker: '🏷 Figurinha', document: '📄 Documento' })[type] || '📎 Arquivo';
}

/** Chamado quando o evento de revoke chega: forca a varredura logo em seguida. */
F.markRevokedInDom = function (msgId, rec) {
  setTimeout(() => {
    const nodes = Array.from(document.querySelectorAll('#main [data-id]'));
    nodes.forEach((n) => {
      const domId = n.getAttribute('data-id') || '';
      if (rec && sameRevokeId(domId, msgId) && isRevokedBubble(n)) {
        n.dataset.wxRevoked = 'done';
        n.dataset.wxRecoveredId = rec.id;
        F.renderRevoked(n, rec);
      } else if (n.dataset.wxRevoked === 'miss') {
        delete n.dataset.wxRevoked;
      }
    });
    // Se o WhatsApp substituiu totalmente o ID, o scanner em lote decide.
    // Nunca fazemos aqui um chute individual por horario.
    if (F.scanRevoked) F.scanRevoked();
  }, 600);
};

// =========================================================== respostas rapidas
F.initQuickReplies = function () {
  let ac = null, items = [], sel = 0, box = null;

  const close = () => { if (ac) { ac.remove(); ac = null; items = []; sel = 0; } };

  const currentBox = () => document.querySelector('#main footer [contenteditable="true"][role="textbox"]');

  const render = (list, query) => {
    close();
    if (!list.length) return;
    items = list;
    ac = U.el('div', { class: 'wx-ac' });
    list.forEach((q, i) => {
      ac.appendChild(U.el('div', {
        class: i === sel ? 'sel' : '',
        onmousedown: (e) => { e.preventDefault(); apply(q); }
      }, [
        U.el('b', {}, [WXtra.settings().quickReplyTrigger + q.shortcut]),
        document.createTextNode('  ' + (q.title || '')),
        U.el('small', {}, [String(q.text).slice(0, 90)])
      ]));
    });
    UI.root.appendChild(ac);
    position();
  };

  const position = () => {
    const b = currentBox();
    if (!ac || !b) return;
    const r = b.getBoundingClientRect();
    ac.style.left = r.left + 'px';
    ac.style.width = Math.min(460, r.width) + 'px';
    ac.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  };

  const apply = async (q) => {
    const b = currentBox();
    if (!b) return;
    close();
    b.focus();
    const trig = WXtra.settings().quickReplyTrigger || '/';
    const text = b.innerText || '';
    const idx = text.lastIndexOf(trig);
    if (idx >= 0) {
      const remove = text.length - idx;
      for (let i = 0; i < remove; i++) {
        b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', keyCode: 8, bubbles: true }));
        document.execCommand('delete', false);
      }
    }
    const chat = await WA.getActiveChat();
    const contact = chat ? { name: chat.name, phone: await WA.getPhoneNumber(chat) } : {};
    document.execCommand('insertText', false, U.template(q.text, null, contact));
    b.dispatchEvent(new InputEvent('input', { bubbles: true }));
  };

  document.addEventListener('keydown', (e) => {
    const s = WXtra.settings();
    if (!s.quickRepliesEnabled) return;
    const b = currentBox();
    if (!b || document.activeElement !== b) { close(); return; }

    if (ac && items.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % items.length; render(items.slice(), null); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; render(items.slice(), null); return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); e.stopPropagation(); apply(items[sel]); return; }
      if (e.key === 'Escape') { close(); return; }
    }
  }, true);

  document.addEventListener('input', U.debounce(() => {
    const s = WXtra.settings();
    if (!s.quickRepliesEnabled) return close();
    const b = currentBox();
    if (!b) return close();
    const trig = s.quickReplyTrigger || '/';
    const text = b.innerText || '';
    const m = text.match(new RegExp('\\' + trig + '([\\w-]*)$'));
    if (!m) return close();
    const q = m[1].toLowerCase();
    const list = (WXtra.state.quickReplies || []).filter((r) =>
      !q || String(r.shortcut).toLowerCase().includes(q) || String(r.title || '').toLowerCase().includes(q));
    sel = 0;
    render(list.slice(0, 12), q);
  }, 90), true);

  window.addEventListener('resize', position);
  document.addEventListener('click', (e) => { if (ac && !ac.contains(e.target)) close(); }, true);
};

// =========================================================== auto resposta
F.initAutoReply = function () {
  const lastReply = new Map();

  WA.onMessage(async (msg) => {
    const s = WXtra.settings();
    if (!s.autoReplyEnabled || !msg) return;
    try {
      if (msg.id && msg.id.fromMe) return;
      if (s.autoReplyOnlyWhenAway && WXtra.state.windowFocused) return;

      const chatId = (msg.from && (msg.from._serialized || msg.from)) || '';
      if (!chatId || chatId.includes('@g.us') && !s.autoReplyGroups) return;
      if (!isRealChat(chatId)) return;

      const cooldown = (s.autoReplyCooldownMin || 60) * 60000;
      if (Date.now() - (lastReply.get(chatId) || 0) < cooldown) return;

      const body = String(msg.body || '').toLowerCase();
      const rule = (s.autoReplyRules || []).find((r) => {
        if (!r.enabled) return false;
        if (r.match === 'any') return true;
        const kws = String(r.keywords || '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
        if (!kws.length) return false;
        return r.match === 'exact' ? kws.includes(body) : kws.some((k) => body.includes(k));
      });
      if (!rule) return;

      await U.sleep(U.rand(1200, 3500));
      await WA.sendText(chatId, U.template(rule.reply, null, { name: msg.notifyName || '' }));
      lastReply.set(chatId, Date.now());
      UI.toast('Auto resposta enviada', null, 2500);
    } catch (err) { console.warn('[WA X] auto-reply', err); }
  });
};

// =========================================================== atalhos in-page
F.initShortcuts = function () {
  document.addEventListener('keydown', (e) => {
    // Este listener e registrado antes de o tutorial existir. Portanto, o
    // bloqueio de Escape precisa acontecer aqui, antes do atalho que fecha o
    // painel e antes dos manipuladores do proprio WhatsApp.
    if ((e.key === 'Escape' || e.code === 'Escape')
      && (F._onboarding || document.querySelector('.wx-onboarding'))) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.shiftKey && e.code === 'KeyP') { e.preventDefault(); UI.togglePanel(); }
    else if (ctrl && e.shiftKey && e.code === 'KeyB') { e.preventDefault(); WXtra.tools.openBulk(); }
    else if (ctrl && e.shiftKey && e.code === 'KeyS') { e.preventDefault(); WXtra.tools.openSchedule(); }
    else if (ctrl && e.shiftKey && e.code === 'KeyO') { e.preventDefault(); WXtra.tools.openNumber(); }
    else if (ctrl && e.shiftKey && e.code === 'KeyE') { e.preventDefault(); F.togglePeek(); }
    else if (ctrl && e.code === 'KeyL') { e.preventDefault(); F.lock(); }
    else if (e.key === 'Escape' && UI.panel && UI.panel.classList.contains('wx-open')) UI.togglePanel(false);
  }, true);
};

// =========================================================== extras de DOM
/**
 * Botoes extras no cabecalho da conversa. Cada um e um clone de um botao real
 * do proprio cabecalho (busca, menu), entao herda tamanho, espacamento, hover
 * e cor do WhatsApp — o que muda e so o desenho do icone.
 */
F.initChatExtras = function () {
  const ACTIONS = [
    {
      id: 'phone', icon: NAV.ICONS.hash, title: 'Copiar numero do contato',
      run: async () => {
        const c = await WA.getActiveChat();
        const phone = await WA.getPhoneNumber(c);
        if (phone) {
          U.copy(phone);
          UI.toast('Numero copiado');
        } else {
          UI.toast(c && c.isGroup
            ? 'Grupos nao possuem um unico numero de telefone'
            : 'Telefone nao disponivel para este contato', 'warn', 4200);
        }
      }
    },
    { id: 'labels', icon: NAV.ICONS.tag, title: 'Etiquetas da conversa', run: () => T.openLabels() },
    { id: 'note', icon: NAV.ICONS.note, title: 'Anotacao privada', run: () => T.openNote() },
    { id: 'schedule', icon: NAV.ICONS.clock, title: 'Agendar mensagem', run: () => T.openSchedule() },
    { id: 'sound', icon: NAV.ICONS.bell, title: 'Som de notificacao deste contato', run: () => T.openContactSound() },
    { id: 'deleted', icon: NAV.ICONS.trash, title: 'Mensagens apagadas nesta conversa', run: () => T.openDeletedForChat() }
  ];

  const inject = U.throttle(() => {
    const header = document.querySelector('#main header');
    if (!header) return;
    // Grupos usam @g.us e nao possuem um telefone unico para copiar.
    const isGroup = WA.isGroup(WA.getActiveChatId());
    const visibleActions = isGroup ? ACTIONS.filter((action) => action.id !== 'phone') : ACTIONS;

    const groupIsSafe = (group) => {
      if (!group || group === header || !header.contains(group)) return false;
      const hr = header.getBoundingClientRect();
      const gr = group.getBoundingClientRect();
      // Um grupo de acoes e compacto e encostado no lado direito. Se ocupar
      // grande parte do cabecalho, os clones seriam espalhados pela barra toda.
      return gr.width >= 60 && gr.width <= Math.min(560, hr.width * 0.62)
        && gr.right >= hr.right - 80;
    };

    const existing = Array.from(header.querySelectorAll('[data-wx-hdr]'));
    if (existing.length) {
      const hasPhoneButton = existing.some((node) => node.dataset.wxHdr === 'phone');
      // Ao trocar entre conversa individual e grupo, remonta somente quando a
      // lista de acoes precisa mudar; do contrario preserva os clones atuais.
      if (groupIsSafe(existing[0].parentElement) && hasPhoneButton === !isGroup) return;
      existing.forEach((node) => node.remove());
    }

    // Os botoes de acao do cabecalho: video, chamada, busca, mais opcoes.
    // Pegamos os ultimos e subimos ate o pai comum — que e a barra horizontal.
    // Usar sample.parentElement direto caia numa coluna e empilhava os icones.
    const buttons = Array.from(header.querySelectorAll('button,[role="button"]'))
      .filter((b) => !b.querySelector('img') && !b.closest('[data-wx-hdr]')); // ignora avatar e clones
    if (buttons.length < 2) return;

    // Escolhe o menor grupo compacto do lado direito que contenha ao menos
    // dois botoes como filhos estruturais distintos.
    const candidates = Array.from(header.querySelectorAll('div,span')).map((node) => {
      if (!groupIsSafe(node)) return null;
      const inside = buttons.filter((button) => node.contains(button));
      const items = new Set(inside.map((button) => NAV.childOf(button, node)));
      return items.size >= 2 ? { node, inside, items: items.size, width: node.getBoundingClientRect().width } : null;
    }).filter(Boolean).sort((a, b) => b.items - a.items || a.width - b.width);
    if (!candidates.length) return;

    const group = candidates[0].node;
    const actions = candidates[0].inside.slice(-3);
    if (actions.length < 2) return;

    const sample = actions[actions.length - 1];
    const template = NAV.childOf(sample, group);

    for (const a of visibleActions.slice().reverse()) {
      const node = NAV.cloneButton(template, {
        title: a.title, icon: a.icon, size: 20,
        onClick: () => a.run()
      });
      node.classList.add('wx-hdr-action');
      const clickTarget = node.matches('button,[role="button"]')
        ? node : node.querySelector('button,[role="button"]');
      if (clickTarget) clickTarget.classList.add('wx-hdr-button');
      const drawing = node.querySelector('svg');
      if (drawing) {
        drawing.classList.add('wx-hdr-icon');
        if (drawing.parentElement) drawing.parentElement.classList.add('wx-hdr-icon-wrap');
      }
      node.dataset.wxHdr = a.id;
      group.insertBefore(node, group.firstChild);
    }
  }, 700);

  U.observe(document.body, inject);
  inject();
};

/**
 * Botao no cabecalho da lista de conversas (ao lado de "WhatsApp"): abre
 * conversa com qualquer numero, sem precisar salvar o contato na agenda.
 */
F.initListHeader = function () {
  const inject = U.throttle(() => {
    if (document.querySelector('[data-wx-list-hdr]')) return;

    const buttons = Array.from(document.querySelectorAll('header button,header [role="button"]'))
      .filter((b) => WXtra.matchesNative(
        b.getAttribute('aria-label') || b.getAttribute('title'), 'newChatAction'
      ));
    if (!buttons.length) return;

    const group = NAV.commonGroup(buttons) || buttons[0].parentElement;
    if (!group) return;

    const template = NAV.childOf(buttons[0], group);
    const node = NAV.cloneButton(template, {
      title: 'Enviar mensagem para um numero (Ctrl+Shift+O)',
      icon: NAV.ICONS.newChat,
      size: 24,
      onClick: () => T.openNumber()
    });
    node.dataset.wxListHdr = '1';
    group.insertBefore(node, group.firstChild);
  }, 700);

  U.observe(document.body, inject);
  inject();
};

/**
 * Esconde os convites para baixar o app nativo: a faixa no rodape da lista de
 * conversas e o cartao da tela vazia. As classes sao hashes, entao localizamos
 * pelo texto e subimos ate o cartao que o contem.
 */
// Tela de carregamento do proprio WhatsApp Web (logo + "WhatsApp" + barra de
// progresso). O rodape sobre criptografia e a ancora mais estavel para
// reconhece-la; o titulo em si e so a palavra "WhatsApp".

F.brandSplash = function () {
  // Depois que a lista de conversas existe, o splash ja saiu de cena
  if (document.querySelector('#pane-side')) return false;

  // A tela de login (QR ou telefone) tambem cita a criptografia no rodape, mas
  // nao e o splash: la o cabecalho e a marca do proprio WhatsApp, em outro
  // tamanho. Trocar o logo ali deixava um icone gigante ao lado do wordmark.
  if (document.querySelector('canvas,input[type="tel"]')) {
    document.querySelectorAll('.wx-splash-logo').forEach((n) => n.remove());
    document.querySelectorAll('.wx-splash-hide').forEach((n) => {
      n.classList.remove('wx-splash-hide');
      delete n.dataset.wxSplash;
    });
    return false;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let anchor = null;
  while (walker.nextNode()) {
    if (WXtra.matchesNative(walker.currentNode.nodeValue, 'encryptionSplash')) {
      anchor = walker.currentNode.parentElement;
      break;
    }
  }
  if (!anchor) return false;

  // Sobe ate o bloco que contem o titulo e a ilustracao
  let box = anchor;
  for (let i = 0; i < 6 && box.parentElement && box.parentElement !== document.body; i++) {
    box = box.parentElement;
    if (box.querySelector('svg') && findSplashTitle(box)) break;
  }

  const title = findSplashTitle(box);
  if (title && title.dataset.wxSplash !== '1') {
    title.textContent = WXtra.t('common.appName');
    title.dataset.wxSplash = '1';
  }

  const logoUrl = window.wxtraBridge && window.wxtraBridge.logoDataUrl;
  const mark = box.querySelector('svg');
  if (logoUrl && mark && !mark.dataset.wxSplash) {
    mark.dataset.wxSplash = '1';
    // Escondemos o SVG original em vez de remove-lo: o no pertence ao React e
    // troca-lo pode quebrar o proximo render. O nosso entra ao lado e some
    // junto quando o React desmonta o bloco inteiro.
    mark.classList.add('wx-splash-hide');
    mark.insertAdjacentElement('afterend', U.el('img', {
      src: logoUrl, alt: '', class: 'wx-splash-logo'
    }));
  }
  return true;
};

/**
 * Cabecalho da tela de login: troca so o simbolo do WhatsApp pelo do Xtra,
 * copiando a medida do original — o logo do splash tem tamanho fixo e ficava
 * desproporcional aqui. O SVG nativo e escondido, nunca removido: ele pertence
 * ao React e some junto quando a tela e desmontada.
 */
F.brandLoginHeader = function () {
  if (document.querySelector('#pane-side')) return false;
  if (!document.querySelector('canvas,input[type="tel"]')) return false;
  // Uma vez so: o cabecalho tem dois SVGs (o simbolo e o wordmark "WhatsApp").
  // Trocar os dois deixava dois X e apagava o nome.
  if (document.querySelector('.wx-login-logo')) return false;
  const logoUrl = F.brandLogoUrl('color'); // fundo claro pede o icone colorido
  if (!logoUrl) return false;

  const mark = Array.from(document.querySelectorAll('svg')).find((node) => {
    if (node.dataset.wxLogin === '1' || node.closest('#wxtra-root')) return false;
    const rect = node.getBoundingClientRect();
    return rect.top < 140 && rect.left < 320
      && rect.width >= 18 && rect.width <= 90
      && rect.height >= 18 && rect.height <= 90
      // O wordmark e bem mais largo que alto; o simbolo e quadrado
      && rect.width <= rect.height * 1.4;
  });
  if (!mark) return false;

  const rect = mark.getBoundingClientRect();
  mark.dataset.wxLogin = '1';
  mark.classList.add('wx-login-hide');
  mark.insertAdjacentElement('afterend', U.el('img', {
    src: logoUrl, alt: '', class: 'wx-login-logo',
    style: { width: Math.round(rect.width) + 'px', height: Math.round(rect.height) + 'px' }
  }));

  // O nome "WhatsApp" e texto vetorizado dentro de um SVG — nao da para editar.
  // Entao o "Xtra" entra como texto proprio, logo depois dele.
  const word = Array.from(document.querySelectorAll('svg')).find((node) => {
    if (node === mark || node.closest('#wxtra-root')) return false;
    const r = node.getBoundingClientRect();
    return r.top < 140 && r.left < 460 && r.height >= 10 && r.height <= 60 && r.width > r.height * 1.4;
  });
  if (word) {
    const wordRect = word.getBoundingClientRect();
    const tone = getComputedStyle(word).color;
    // O wordmark e um SVG de nivel de bloco: sem isto o "Xtra" cai para a
    // linha de baixo. Alinhamos os dois na mesma linha, sem quebra.
    word.classList.add('wx-login-wordmark');
    if (word.parentElement) word.parentElement.classList.add('wx-login-brand');
    word.insertAdjacentElement('afterend', U.el('span', {
      class: 'wx-login-word',
      style: {
        fontSize: Math.max(13, Math.round(wordRect.height * 0.92)) + 'px',
        color: tone && tone !== 'rgba(0, 0, 0, 0)' ? tone : 'var(--wx-accent)'
      }
    }, ['Xtra']));
  }
  return true;
};

function findSplashTitle(root) {
  return Array.from(root.querySelectorAll('div,span,h1,h2,h3'))
    .find((n) => !n.children.length && WXtra.matchesNative(n.textContent, 'brandName', true)) || null;
}

/** Observa ate a marca ser aplicada; para sozinho quando o WhatsApp carrega. */
F.initSplashWatch = function () {
  let mo = null;
  let timer = null;
  let announced = false;
  const done = () => {
    if (timer) { clearInterval(timer); timer = null; }
    // U.observe devolve o proprio MutationObserver, entao paramos com disconnect
    if (mo) { mo.disconnect(); mo = null; }
  };
  // A view do WhatsApp fica escondida atras do splash do shell ate aqui: a
  // interface esta montada quando aparece a lista de conversas (sessao ativa)
  // ou a tela de login (QR em canvas / entrada por telefone).
  const announce = () => {
    if (announced) return;
    // Um `canvas` qualquer nao serve: a propria tela de carregamento do
    // WhatsApp desenha um, e a view aparecia no meio do caminho — o usuario via
    // o splash do Xtra dar lugar ao splash deles. O QR do login e grande.
    const qr = Array.from(document.querySelectorAll('canvas'))
      .some((c) => c.getBoundingClientRect().width >= 180);
    const ready = !!document.querySelector('#pane-side')
      || !!document.querySelector('input[type="tel"]')
      || qr;
    if (!ready) return;
    announced = true;
    WXtra.send('wa:ui-ready', true);
  };
  const scan = U.throttle(() => {
    try {
      announce();
      if (document.querySelector('#pane-side')) return done();
      F.brandSplash();
      F.brandLoginHeader();
    } catch (_) {}
  }, 250);

  mo = U.observeRaw(document.body, scan);
  timer = setInterval(scan, 500);
  // Rede de seguranca: se o splash nunca sair, nao ficamos varrendo para sempre
  setTimeout(done, 180000);
  scan();
};

/**
 * A CSP do WhatsApp permite `blob:` mas pode bloquear `data:`. O preload
 * entrega o PNG como data-url; convertendo-o de forma sincrona, o logo fica
 * disponivel desde a primeira renderizacao do cartao.
 */
F.brandLogoUrl = function (variant) {
  // `nav` e o logo branco, para os fundos escuros do app; `color` e o icone
  // original, usado onde o fundo e claro (a tela de login do WhatsApp).
  const key = variant === 'color' ? 'logoDataUrl' : 'navLogoDataUrl';
  const cache = F._brandLogoUrls || (F._brandLogoUrls = {});
  if (cache[key]) return cache[key];
  const assets = window.__WXTRA_ASSETS__ || {};
  const bridge = window.wxtraBridge || {};
  const source = assets[key] || bridge[key] || assets.logoDataUrl || bridge.logoDataUrl || '';
  if (!source || !source.startsWith('data:')) return source;
  try {
    const match = source.match(/^data:([^;,]+)?(?:;base64)?,(.*)$/i);
    if (!match) return source;
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    cache[key] = URL.createObjectURL(new Blob([bytes], { type: match[1] || 'image/png' }));
    return cache[key];
  } catch (_) { return source; }
};

/** Mantem o logo Xtra no cartao quando o React recria apenas a ilustracao. */
F.ensureBrandHero = function (box, titleEl) {
  if (!box || !titleEl || !box.isConnected) return false;
  const heroUrl = F.brandLogoUrl();
  if (!heroUrl) return false;

  let hero = box.querySelector('.wx-brand-hero');
  // A ilustracao real e um SVG Lottie de 156×132. Encontramos o proprio SVG,
  // sem depender de dimensoes calculadas (que ainda sao zero no primeiro frame).
  const art = Array.from(box.querySelectorAll('svg'))
    .find((svg) => svg.getAttribute('viewBox') === '0 0 156 132')
    || box.querySelector('svg');

  if (!hero) {
    hero = U.el('img', { src: heroUrl, alt: WXtra.t('common.appName'), class: 'wx-brand-hero' });
    if (art) art.insertAdjacentElement('afterend', hero);
    else titleEl.parentElement.insertBefore(hero, titleEl);
  }
  if (art) art.classList.add('wx-brand-hero-hide');
  return true;
};

F.brandWelcome = function (titleEl) {
  if (!titleEl || titleEl.dataset.wxBranded === '1') return false;

  let box = titleEl;
  for (let i = 0; i < 8 && box.parentElement; i++) {
    const buttons = Array.from(box.querySelectorAll('button,[role="button"],a'));
    if (buttons.some((b) => WXtra.matchesNative(b.innerText, 'downloadAction', true))) break;
    box = box.parentElement;
    if (box === document.body || box.id === 'app' || box.id === 'main') return false;
  }

  const action = Array.from(box.querySelectorAll('button,[role="button"],a'))
    .find((b) => WXtra.matchesNative(b.innerText, 'downloadAction', true));
  if (!action) return false;

  const textNodes = [];
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  const copyNode = textNodes.find((n) => WXtra.matchesNative(n.nodeValue, 'downloadCopy'));

  titleEl.textContent = WXtra.t('common.appName');
  titleEl.dataset.wxBranded = '1';
  titleEl.classList.add('wx-brand-welcome-title');
  box.classList.remove('wx-banner-hidden');
  box.classList.add('wx-brand-welcome');

  // Mantemos o botao original do WhatsApp para preservar a geometria e os
  // estados visuais nativos; somente mudamos seu texto e destino.
  action.textContent = WXtra.ts('Ver no GitHub');
  if (action.tagName === 'A') {
    action.href = GITHUB_URL;
    action.target = '_blank';
    action.rel = 'noopener noreferrer';
  }
  action.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    WXtra.invoke('shell:open-external', GITHUB_URL);
  }, true);

  const copy = WXtra.ts('Uma experiência mais completa para suas conversas, com mais privacidade, personalização, produtividade e controle.');
  let copyEl = copyNode && copyNode.parentElement;
  if (copyEl) copyEl.textContent = copy;
  else {
    copyEl = U.el('div', { class: 'wx-brand-welcome-copy' }, [copy]);
    titleEl.insertAdjacentElement('afterend', copyEl);
  }
  copyEl.classList.add('wx-brand-welcome-copy');

  // Referencia rapida dos recursos que podem ser abertos sem sair da tela
  // inicial. Os atalhos tambem sao apresentados no tutorial de primeiro uso.
  if (!box.querySelector('.wx-brand-shortcuts')) {
    const shortcuts = U.el('div', { class: 'wx-brand-shortcuts' }, [
      U.el('span', { class: 'wx-brand-shortcuts-title' }, ['Atalhos rápidos']),
      U.el('div', { class: 'wx-brand-shortcuts-list' }, [
        ['Ctrl + Shift + P', 'Painel'],
        ['Ctrl + Shift + B', 'Envio em massa'],
        ['Ctrl + Shift + S', 'Agendar'],
        ['Ctrl + Shift + O', 'Abrir conversa']
      ].map(([keys, label]) => U.el('span', { class: 'wx-brand-shortcut' }, [
        U.el('kbd', {}, [keys]), label
      ])))
    ]);
    copyEl.insertAdjacentElement('afterend', shortcuts);
  }

  // `box` empilha os filhos em coluna (titulo, texto, botao); o pai imediato
  // do botao costuma ser so um wrapper de linha para centraliza-lo. Anexar
  // direto em `box` garante uma linha propria, em vez de ficar ao lado do
  // botao dentro desse wrapper.
  const credit = U.el('div', { class: 'wx-brand-credit' }, ['Desenvolvido com ❤️ por Vinicius Rossi']);
  box.appendChild(credit);

  // Logo branco: o cartao tem fundo escuro, onde a versao verde some.
  const heroUrl = F.brandLogoUrl();
  if (!heroUrl) return true;
  // A troca precisa acontecer neste mesmo frame. O trecho abaixo fica como
  // segunda tentativa para renders posteriores do React.
  F.ensureBrandHero(box, titleEl);

  /**
   * Troca a ilustracao do cartao pelo logo da marca.
   *
   * A versao anterior so aceitava um elemento quadrado de 36-120px e apenas
   * div/span — a arte do WhatsApp e um retangulo largo (e costuma ser <img> ou
   * <svg>), entao nunca era encontrada. Agora pegamos a maior midia acima do
   * titulo, seja qual for a forma.
   */
  const installHero = () => {
    if (!box.isConnected || box.querySelector('.wx-brand-hero')) return;
    const tr = titleEl.getBoundingClientRect();

    let art = null;
    for (const scope of [box, box.parentElement].filter(Boolean)) {
      const found = Array.from(scope.querySelectorAll('img,svg,canvas'))
        .filter((n) => {
          if (n.closest('#wxtra-root') || n.classList.contains('wx-brand-hero')) return false;
          const r = n.getBoundingClientRect();
          return r.width >= 40 && r.height >= 40 && r.top < tr.top + 8;
        })
        .sort((a, b) => {
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          return rb.width * rb.height - ra.width * ra.height;
        });
      if (found.length) { art = found[0]; break; }
    }

    const hero = U.el('img', { src: heroUrl, alt: 'WhatsApp Xtra', class: 'wx-brand-hero' });
    if (art) {
      // Escondemos a arte original em vez de remover: o no e do React.
      art.classList.add('wx-brand-hero-hide');
      art.insertAdjacentElement('afterend', hero);
    } else {
      box.insertBefore(hero, titleEl);
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(installHero));
  return true;
};

// =========================================================== primeiro uso
F.startOnboarding = function () {
  const oldLayer = UI.root && UI.root.querySelector('.wx-onboarding');
  if (F._onboarding && oldLayer) return false;
  if (!oldLayer) F._onboarding = false;
  if (!UI.root) return false;
  const navItem = (id) => (NAV._items || []).find((n) => n.isConnected && n.dataset.wxNav === id)
    || document.querySelector(`[data-wx-nav="${id}"]`);
  const xButton = navItem('wxtra') || NAV._fallback;
  if (!xButton) return false;
  const openMenu = () => NAV.toggleMenu(navItem('wxtra') || NAV._fallback) || NAV._menu;
  const openMenuItem = (text) => {
    const menu = openMenu();
    return Array.from((menu && menu.querySelectorAll('.wx-menu-item')) || [])
      .find((node) => (node.innerText || '').toLowerCase().includes(text.toLowerCase()));
  };
  const unionTarget = (...nodes) => ({
    get isConnected() { return nodes.length > 0 && nodes.every((node) => node && node.isConnected); },
    getBoundingClientRect() {
      const rects = nodes.map((node) => node.getBoundingClientRect());
      const left = Math.min(...rects.map((r) => r.left));
      const top = Math.min(...rects.map((r) => r.top));
      const right = Math.max(...rects.map((r) => r.right));
      const bottom = Math.max(...rects.map((r) => r.bottom));
      return { left, top, right, bottom, width: right - left, height: bottom - top };
    }
  });

  let demoModal = null;
  const closeDemoView = () => {
    document.body.classList.remove('wx-tutorial-privacy-demo');
    document.querySelectorAll('.wx-tutorial-privacy-row')
      .forEach((node) => node.classList.remove('wx-tutorial-privacy-row'));
    document.querySelectorAll('.wx-tutorial-privacy-avatar')
      .forEach((node) => node.classList.remove('wx-tutorial-privacy-avatar'));
    document.querySelectorAll('.wx-tutorial-privacy-button')
      .forEach((node) => node.classList.remove('wx-tutorial-privacy-button'));
    NAV.closeMenu();
    if (demoModal) { try { demoModal.close(); } catch (_) {} demoModal = null; }
    if (UI.panel && UI.panel.classList.contains('wx-open')) UI.togglePanel(false);
  };

  const steps = [
    {
      open: () => navItem('wxtra') || NAV._fallback,
      title: 'Botão do WhatsApp Xtra',
      text: 'Clique no X para abrir o menu de ferramentas. Durante este tutorial, nenhuma mensagem será enviada e nenhuma configuração será salva.'
    },
    {
      open: openMenu,
      title: 'Menu de ferramentas',
      text: 'Este é o menu completo. A partir de agora, o tutorial destacará e explicará cada opção separadamente.'
    },
    {
      open: () => openMenuItem('Painel WA Xtra'),
      title: 'Painel WA Xtra',
      text: 'Abre o painel principal do Xtra. Nele ficam respostas rápidas, agendamentos, privacidade, notificações e outras ferramentas.'
    },
    {
      open: () => { UI.togglePanel(true); UI.openTab('quick'); return UI.panel && UI.panel.querySelector('.wx-panel-box'); },
      title: 'Painel aberto',
      text: 'Esta é a tela real do painel. Use as abas superiores para mudar de categoria e os botões para executar cada ação.'
    },
    {
      open: () => openMenuItem('Envio em massa'),
      title: 'Envio em massa',
      text: 'Envia uma mesma mensagem para vários contatos. Aceita uma lista digitada ou importada de um arquivo CSV.'
    },
    {
      open: () => { demoModal = T.openBulk(); return demoModal && demoModal.modal; },
      title: 'Tela de envio em massa',
      text: 'Informe os destinatários e a mensagem. Os intervalos e pausas reduzem a velocidade do envio. Nada será enviado com os campos vazios.'
    },
    {
      open: () => openMenuItem('Agendar mensagem'),
      title: 'Agendar mensagem',
      text: 'Programa uma mensagem para uma data e hora futuras. Também permite anexar uma imagem e configurar repetição.'
    },
    {
      open: async () => { demoModal = await T.openSchedule(); return demoModal && demoModal.modal; },
      title: 'Tela de agendamento',
      text: 'Escolha o destino, escreva a mensagem e defina data e hora. O agendamento só será salvo quando você clicar em Agendar.'
    },
    {
      open: () => openMenuItem('Abrir conversa por numero'),
      title: 'Conversa sem salvar contato',
      text: 'Abre uma conversa usando apenas o número de telefone, sem adicionar a pessoa à agenda.'
    },
    {
      open: () => { demoModal = T.openNumber(); return demoModal && demoModal.modal; },
      title: 'Tela para abrir um número',
      text: 'Digite o número com DDI e DDD. A mensagem inicial é opcional. A conversa somente será aberta ao clicar em Abrir.'
    },
    {
      open: () => openMenuItem('Mensagens apagadas'),
      title: 'Mensagens apagadas',
      text: 'Abre o histórico das mensagens que o Xtra registrou antes de serem apagadas no WhatsApp.'
    },
    {
      open: () => { UI.togglePanel(true); UI.openTab('deleted'); return UI.panel && UI.panel.querySelector('.wx-panel-box'); },
      title: 'Histórico de mensagens apagadas',
      text: 'Aqui você consulta o conteúdo recuperado. O tempo de armazenamento pode ser alterado nas preferências.'
    },
    {
      open: () => openMenuItem('Espiada:'),
      title: 'Espiada',
      text: 'Permite abrir conversas temporariamente sem confirmar a leitura. Ao sair da Espiada, você escolhe se deseja confirmar as mensagens como lidas.'
    },
    {
      open: () => openMenuItem('Modo fantasma:'),
      title: 'Modo fantasma',
      text: 'Desativa a confirmação de leitura da conta de forma contínua. Diferente da Espiada, permanece ativo até você desligá-lo.'
    },
    {
      open: () => openMenuItem('Som deste contato'),
      title: 'Som deste contato',
      text: 'Define um som de notificação exclusivo para a conversa que estiver aberta naquele momento.'
    },
    {
      open: () => openMenuItem('Exportar'),
      title: 'Exportar',
      text: 'Abre as opções para exportar contatos, participantes de grupos ou o histórico da conversa atual.'
    },
    {
      open: () => openMenuItem('Bloquear app'),
      title: 'Bloquear aplicativo',
      text: 'Bloqueia imediatamente o WhatsApp Xtra usando o PIN configurado nas preferências.'
    },
    {
      open: () => openMenuItem('Preferencias'),
      title: 'Preferências',
      text: 'Abre a janela de configurações completas do aplicativo, incluindo aparência, sons, privacidade e comportamento da janela.'
    },
    {
      open: () => {
        document.body.classList.add('wx-tutorial-privacy-demo');
        const side = document.querySelector('#pane-side') || document.querySelector('[aria-label][role="grid"]');
        const eye = navItem('privacy');
        F.chatRows().forEach((row) => row.classList.add('wx-tutorial-privacy-row'));
        if (side) side.querySelectorAll('img').forEach((img) => img.classList.add('wx-tutorial-privacy-avatar'));
        if (eye) eye.classList.add('wx-tutorial-privacy-button');
        return side && eye ? unionTarget(side, eye) : (side || eye);
      },
      title: 'Botão de modo privacidade',
      text: 'A área destacada em verde está borrada ao vivo. Isso mostra como o botão do olho protege nomes, mensagens e fotos. A demonstração é temporária e não altera sua configuração.'
    },
    {
      open: () => document.querySelector('.wx-brand-shortcuts') || navItem('wxtra'),
      title: 'Atalhos de teclado',
      text: 'Ctrl + Shift + P abre o painel; B abre o envio em massa; S abre o agendamento; O abre uma conversa por número.'
    }
  ];

  F._onboarding = true;
  const layer = U.el('div', { class: 'wx-onboarding' });
  const focus = U.el('div', { class: 'wx-onboarding-focus' });
  const card = U.el('section', { class: 'wx-onboarding-card', role: 'dialog', 'aria-modal': 'true' });
  layer.append(focus, card);
  UI.root.appendChild(layer);
  let index = 0;
  let current = null;
  let disposed = false;
  let busy = false;
  let trackingFrame = 0;

  // O guia e modal: cliques fora dos controles nao fecham menus, paineis ou
  // modais demonstrativos. Escape tambem nao abandona uma etapa pela metade.
  const guardPointer = (event) => {
    const action = event.target && event.target.closest
      && event.target.closest('.wx-onboarding-card button');
    if (action) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };
  const guardKey = (event) => {
    if (event.key !== 'Escape' && event.code !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };
  document.addEventListener('mousedown', guardPointer, true);
  document.addEventListener('click', guardPointer, true);
  document.addEventListener('keydown', guardKey, true);

  const place = () => {
    if (!current || !current.isConnected) { focus.style.display = 'none'; return; }
    const r = current.getBoundingClientRect();
    if (!r.width || !r.height) { focus.style.display = 'none'; return; }
    focus.style.display = '';
    const pad = 6;
    const focusLeft = Math.max(4, r.left - pad);
    const focusTop = Math.max(4, r.top - pad);
    const focusRight = Math.min(window.innerWidth - 4, r.right + pad);
    const focusBottom = Math.min(window.innerHeight - 4, r.bottom + pad);
    focus.style.left = Math.round(focusLeft) + 'px';
    focus.style.top = Math.round(focusTop) + 'px';
    focus.style.width = Math.max(0, Math.round(focusRight - focusLeft)) + 'px';
    focus.style.height = Math.max(0, Math.round(focusBottom - focusTop)) + 'px';

    // O cartao acompanha o alvo: tenta direita, esquerda, abaixo e acima,
    // escolhendo o primeiro espaco que nao cubra o elemento demonstrado.
    const gap = 12;
    const margin = 12;
    const cw = card.offsetWidth || 336;
    const ch = card.offsetHeight || 220;
    let left;
    let top;
    if (r.right + gap + cw <= window.innerWidth - margin) {
      left = r.right + gap;
      top = Math.max(margin, Math.min(r.top, window.innerHeight - ch - margin));
    } else if (r.left - gap - cw >= margin) {
      left = r.left - gap - cw;
      top = Math.max(margin, Math.min(r.top, window.innerHeight - ch - margin));
    } else if (r.bottom + gap + ch <= window.innerHeight - margin) {
      left = Math.max(margin, Math.min(r.left + (r.width - cw) / 2, window.innerWidth - cw - margin));
      top = r.bottom + gap;
    } else if (r.top - gap - ch >= margin) {
      left = Math.max(margin, Math.min(r.left + (r.width - cw) / 2, window.innerWidth - cw - margin));
      top = r.top - gap - ch;
    } else {
      left = Math.max(margin, window.innerWidth - cw - margin);
      top = Math.max(margin, window.innerHeight - ch - margin);
    }
    card.style.setProperty('left', Math.round(left) + 'px', 'important');
    card.style.setProperty('top', Math.round(top) + 'px', 'important');
  };

  const track = () => {
    if (disposed) return;
    place();
    trackingFrame = requestAnimationFrame(track);
  };

  const cancelTour = () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('resize', place);
    cancelAnimationFrame(trackingFrame);
    document.removeEventListener('mousedown', guardPointer, true);
    document.removeEventListener('click', guardPointer, true);
    document.removeEventListener('keydown', guardKey, true);
    closeDemoView();
    layer.remove();
    F._onboarding = false;
    F._onboardingCancel = null;
  };
  F._onboardingCancel = cancelTour;

  const done = async () => {
    if (disposed) return;
    cancelTour();
    await WXtra.setSetting({ onboardingSeen: true });
  };

  const show = async () => {
    if (busy || disposed) return;
    busy = true;
    const step = steps[index];
    closeDemoView();
    try { current = await step.open(); } catch (err) {
      console.warn('[WA X] tutorial:', err.message);
      current = null;
    }
    if (disposed) { busy = false; return; }
    UI.root.appendChild(layer);
    const children = [
      U.el('div', { class: 'wx-onboarding-progress' }, [U.el('i', { style: { width: `${((index + 1) / steps.length) * 100}%` } })]),
      U.el('div', { class: 'wx-onboarding-step' }, [`Passo ${index + 1} de ${steps.length}`]),
      U.el('h3', {}, [step.title]),
      U.el('p', {}, [step.text])
    ];
    if (step.list) children.push(U.el('ul', { class: 'wx-onboarding-list' }, step.list.map((item) => U.el('li', {}, [item]))));
    children.push(
      U.el('div', { class: 'wx-onboarding-actions' }, [
        U.el('div', { class: 'wx-row' }, [
          index ? UI.button('Voltar', () => { index--; busy = false; show(); }, 'sm ghost') : null,
          UI.button(index === steps.length - 1 ? 'Concluir' : 'Próximo', () => {
            if (index === steps.length - 1) done(); else { index++; busy = false; show(); }
          }, 'sm')
        ]),
        UI.button('Pular', done, 'sm ghost')
      ])
    );
    card.replaceChildren(...children);
    place();
    busy = false;
  };
  window.addEventListener('resize', place);
  show();
  trackingFrame = requestAnimationFrame(track);
  return true;
};

F.maybeStartOnboarding = function (attempt) {
  if (WXtra.settings().onboardingSeen || F._onboarding || F._onboardingScheduled) return;
  F._onboardingScheduled = true;
  setTimeout(() => {
    F._onboardingScheduled = false;
    if (!WXtra.settings().onboardingSeen && !F.startOnboarding() && (attempt || 0) < 5) {
      F.maybeStartOnboarding((attempt || 0) + 1);
    }
  }, 1200);
};

/** Reinicia o tour pelo botao do painel, inclusive depois de ja concluido. */
F.replayOnboarding = async function () {
  if (F._onboardingCancel) F._onboardingCancel();
  const oldLayer = UI.root && UI.root.querySelector('.wx-onboarding');
  if (oldLayer) oldLayer.remove();
  // Fecha demonstracoes incompletas de uma versao anterior do tour antes de
  // iniciar outra; assim nenhum modal invisivel bloqueia o botao de teste.
  if (UI.root) UI.root.querySelectorAll('.wx-overlay').forEach((overlay) => overlay.remove());
  if (UI.panel && UI.panel.classList.contains('wx-open')) UI.togglePanel(false);
  document.body.classList.remove('wx-tutorial-privacy-demo');
  F._onboarding = false;
  F._onboardingScheduled = false;
  await WXtra.setSetting({ onboardingSeen: false });
  // A barra pode estar sendo recriada pelo React enquanto o painel fecha.
  // Uma segunda tentativa curta cobre esse caso sem exigir reiniciar o app.
  setTimeout(() => {
    if (!F.startOnboarding()) setTimeout(() => F.startOnboarding(), 800);
  }, 80);
};

/**
 * Rotulo do botao SEM o nome do icone: o innerText vem como "Baixaric-download"
 * (texto + nome do glifo), entao a comparacao exata com "Baixar" nunca batia e
 * o cartao inteiro nao era reconhecido — sumia so o conteudo.
 */
function ownLabel(button) {
  const own = Array.from(button.childNodes)
    .filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean)[0];
  return own || button.innerText;
}

F.hideBanners = function () {
  // O convite "Baixar o WhatsApp para Windows" some tambem na tela de login. O
  // cartao de boas-vindas do Xtra, porem, so entra com a conta conectada: no
  // login ele cobria o QR code, com cores ilegiveis.
  const loggedIn = !!document.querySelector('#pane-side');
  if (!loggedIn) document.querySelectorAll('.wx-welcome,.wx-intro-hidden').forEach((n) => {
    if (n.classList.contains('wx-welcome')) n.remove(); else n.classList.remove('wx-intro-hidden');
  });
  if (WXtra.settings().hideAdsAndBanners === false) {
    document.querySelectorAll('.wx-banner-hidden')
      .forEach((n) => n.classList.remove('wx-banner-hidden'));
    return;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const hits = [];
  while (walker.nextNode()) {
    const v = walker.currentNode.nodeValue;
    if (WXtra.matchesNative(v, 'downloadBanner')) hits.push(walker.currentNode.parentElement);
  }

  for (const el of hits) {
    if (!el || el.closest('#wxtra-root') || el.closest('.wx-banner-hidden')) continue;

    // Na tela sem conversa aberta, o convite vira a apresentacao do WX em
    // vez de simplesmente desaparecer. Faixas menores continuam ocultas.
    if (loggedIn && WXtra.matchesNative(el.innerText || el.textContent, 'downloadWelcome')) {
      if (F.brandWelcome(el)) continue;
    }

    // O cartao e o ancestral mais proximo que contem o texto E o botao de acao
    // ("Baixar"). Parar nele evita levar junto os atalhos da tela inicial
    // (Enviar documento / Adicionar contato / Perguntar a Meta AI).
    let box = null;
    let cur = el;
    for (let i = 0; i < 8 && cur && cur.parentElement; i++) {
      cur = cur.parentElement;
      if (cur === document.body || cur.id === 'app' || cur.id === 'main' || cur.id === 'pane-side') break;
      const cta = Array.from(cur.querySelectorAll('button,[role="button"],a'))
        .some((b) => WXtra.matchesNative(ownLabel(b), 'downloadAction', true));
      if (cta) { box = cur; break; }
    }

    // Sem botao identificavel: esconde o menor bloco que ainda contem a frase
    if (!box) {
      box = el;
      for (let i = 0; i < 3 && box.parentElement; i++) {
        const p = box.parentElement;
        if (p === document.body || p.id === 'app' || p.id === 'main' || p.id === 'pane-side') break;
        if ((p.innerText || '').length > 160) break;
        box = p;
      }
    }
    // Esconde o cartao inteiro (com a borda), nao so o conteudo: sobe enquanto o
    // pai for apenas um invólucro desse bloco. Nunca sobe para algo que contenha
    // o login (QR/telefone) ou a lista de conversas.
    for (let i = 0; i < 6; i++) {
      const p = box.parentElement;
      if (!p || p === document.body || p.id === 'app' || p.id === 'main' || p.id === 'pane-side') break;
      if (p.children.length !== 1) break;
      if (p.querySelector('canvas,input[type="tel"],#pane-side')) break;
      box = p;
    }
    box.classList.add('wx-banner-hidden');
  }

  // O React pode recriar so a ilustracao nativa depois de o texto ja ter sido
  // personalizado. Reaplicamos o logo em cada mutacao, sem esperar o timer.
  document.querySelectorAll('.wx-brand-welcome').forEach((box) => {
    const title = box.querySelector('.wx-brand-welcome-title');
    if (title) F.ensureBrandHero(box, title);
  });
};

F.initBannerWatch = function () {
  if (F._bannerWatchStarted) return;
  F._bannerWatchStarted = true;
  // A tela inicial e montada em partes pelo React. Um throttle curto troca o
  // cartao assim que titulo e botao coexistem, sem aguardar o WA.ready.
  const scan = U.throttle(() => {
    F.hideBanners();
    // A tela sem conversa aberta leva a apresentacao do Xtra no lugar do
    // cartao promocional do WhatsApp.
    try { if (WXtra.dash) WXtra.dash.mountWelcome(); } catch (_) {}
  }, 600);
  U.observe(document.body, scan);
  U.every(scan, 3000);
  scan();
};

WXtra.hexAlpha = hexAlpha;
