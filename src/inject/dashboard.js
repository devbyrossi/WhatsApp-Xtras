/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
// ---------------------------------------------------------------------------
// A tela sem conversa aberta e a dashboard do Xtra: no lugar do convite "baixe
// o app" do WhatsApp entram os numeros do dia, a atividade da semana, o que
// esta agendado, o que foi apagado e as acoes rapidas.
//
// Ela vive dentro do proprio painel da direita (nao em um portal fixo), entao
// aparece e some junto com ele: abrir uma conversa faz o React trocar o
// container e levar a dashboard junto, sem nenhum controle de visibilidade.
// ---------------------------------------------------------------------------
const DASH = WXtra.dash = {};

/** Traducao pelo texto-fonte, como no resto da interface injetada. */
const S = (value) => (WXtra.ts ? WXtra.ts(value) : value);

const REFRESH_MS = 15000;
const CHART_DAYS = 7;

/**
 * Cliques ficam contidos: a area vazia do WhatsApp tem handlers proprios que
 * reagem a qualquer clique dentro dela.
 */
function on(node, fn) {
  node.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    fn(event);
  });
  return node;
}

function startOfDay() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return S('Bom dia');
  if (h < 18) return S('Boa tarde');
  return S('Boa noite');
}

function today() {
  try {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long', day: '2-digit', month: 'long'
    });
  } catch (_) { return ''; }
}

function bytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  if (v < 1048576) return (v / 1024).toFixed(0) + ' KB';
  if (v < 1073741824) return (v / 1048576).toFixed(1) + ' MB';
  return (v / 1073741824).toFixed(1) + ' GB';
}

/**
 * Clica num filtro nativo da lista ("Não lidas", "Favoritas"...). As classes sao
 * ofuscadas e o texto muda com o idioma, entao a busca vai pelo dicionario de
 * rotulos nativos. Os chips ficam acima da lista, fora do #pane-side — foi por
 * isso que a primeira versao, presa nele, nunca achava nada.
 */
function clickNativeFilter(key) {
  const nodes = Array.from(document.querySelectorAll(
    '#app button,#app [role="button"],#app [role="tab"],#app [role="radio"]'
  ));
  const hit = nodes.find((node) => {
    const text = (node.getAttribute('aria-label') || node.innerText || '').trim();
    return text && text.length <= 30 && WXtra.matchesNative(text, key);
  });
  if (!hit) return false;
  (hit.closest('button,[role="button"],[role="tab"],[role="radio"]') || hit).click();
  return true;
}

function chatIdOf(chat) {
  return chat && chat.id && chat.id.toString ? chat.id.toString() : String((chat && chat.id) || '');
}

/**
 * Numeros vindos do proprio WhatsApp. O ChatStore e a unica fonte que conhece
 * nao lidas e atividade sem varrer mensagem por mensagem.
 */
function chatNumbers() {
  const store = WA.store('ChatStore');
  const models = store && store.getModelsArray ? store.getModelsArray() : [];
  const from = startOfDay();
  const numbers = {
    unread: 0, unreadChats: 0, activeToday: 0, groups: 0,
    archived: 0, total: models.length,
    pending: [], pinned: [], muted: [], activeGroups: [], labelled: [], noted: []
  };
  const labelMap = WXtra.state.chatLabels || {};
  const labels = WXtra.state.labels || [];
  const notes = WXtra.state.notes || {};

  for (const chat of models) {
    const id = chatIdOf(chat);
    const t = (Number(chat.t) || 0) * 1000;
    const name = (chat.formattedTitle || chat.name || id).slice(0, 40);
    const isGroup = !!chat.isGroup || /@g\.us$/.test(id);
    const count = Number(chat.unreadCount) || 0;

    if (count > 0) {
      numbers.unread += count;
      numbers.unreadChats++;
      numbers.pending.push({ id, name, count, t });
    }
    if (t >= from) {
      numbers.activeToday++;
      if (isGroup) numbers.activeGroups.push({ id, name, count, t });
    }
    if (isGroup) numbers.groups++;
    if (chat.archive) numbers.archived++;
    if (chat.pin) numbers.pinned.push({ id, name, count, t });
    // `WA.isMuted` tambem cobre o silencio com prazo, nao so o permanente
    if (WA.isMuted(chat)) numbers.muted.push({ id, name, count, t });

    const tags = (labelMap[id] || [])
      .map((labelId) => labels.find((l) => l.id === labelId))
      .filter(Boolean);
    if (tags.length) numbers.labelled.push({ id, name, t, tags });
    if (notes[id]) numbers.noted.push({ id, name, t, note: notes[id] });
  }

  const byRecent = (a, b) => b.t - a.t;
  numbers.pending.sort((a, b) => b.count - a.count || b.t - a.t);
  numbers.pinned.sort(byRecent);
  numbers.muted.sort((a, b) => b.count - a.count || b.t - a.t);
  numbers.activeGroups.sort(byRecent);
  numbers.labelled.sort(byRecent);
  numbers.noted.sort(byRecent);
  return numbers;
}

// --------------------------------------------------------------------- ligacoes
const CALL_ICON = {
  voice: 'M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.4 2.4.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1-9.4 0-17-7.6-17-17 0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .8-.2 1l-2.3 2.2z',
  video: 'M15 8.5V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2.5l4 3.2c.7.5 1.6 0 1.6-.8V6.1c0-.8-.9-1.3-1.6-.8L15 8.5z'
};

function callLabel(call) {
  const kind = call.video ? S('vídeo') : S('voz');
  if (call.outcome === 'Missed') return S('Perdida') + ' · ' + kind;
  if (call.outcome === 'Rejected') return S('Recusada') + ' · ' + kind;
  if (call.outcome === 'Failed') return S('Falhou') + ' · ' + kind;
  if (call.outcome === 'AcceptedElsewhere') return S('Atendida em outro aparelho');
  if (call.duration > 0) {
    const time = call.duration < 60
      ? call.duration + 's'
      : Math.round(call.duration / 60) + ' min';
    return time + ' · ' + kind;
  }
  return kind;
}

function callRow(call) {
  const missed = call.outcome === 'Missed' || call.outcome === 'Failed';
  const path = call.video ? CALL_ICON.video : CALL_ICON.voice;
  const node = U.el('div', { class: 'wx-dash-row clickable wx-dash-call' + (missed ? ' missed' : '') }, [
    U.el('div', { class: 'wx-dash-row-top' }, [
      U.el('i', {
        class: 'wx-call-icon',
        title: call.outgoing ? S('Você ligou') : S('Ligação recebida'),
        html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`
      }),
      U.el('strong', {}, [call.name]),
      U.el('span', {}, [U.fmtDate(call.t)])
    ]),
    U.el('p', {}, [(call.outgoing ? '↗ ' : '↙ ') + callLabel(call)])
  ]);
  return on(node, () => WA.openChat(call.chatId));
}

function statCard(key, label, hint) {
  return U.el('div', { class: 'wx-dash-stat' }, [
    U.el('strong', { 'data-dash': key }, ['—']),
    U.el('span', {}, [label]),
    U.el('small', { 'data-dash': key + '-hint' }, [hint || ''])
  ]);
}

function card(title, key, actionLabel, onAction, extraClass) {
  return U.el('section', { class: 'wx-dash-card' + (extraClass ? ' ' + extraClass : '') }, [
    U.el('header', {}, [
      U.el('h3', {}, [title]),
      onAction ? on(U.el('button', { class: 'wx-dash-link', type: 'button' }, [actionLabel]), onAction) : null
    ]),
    U.el('div', { class: 'wx-dash-list', 'data-dash': key }, [
      U.el('p', { class: 'wx-dash-empty' }, [S('Carregando…')])
    ])
  ]);
}

const ACTIONS = [
  ['bulk', 'Envio em massa', 'M3 5h18v3H3V5zm0 5h12v3H3v-3zm0 5h18v3H3v-3z'],
  ['schedule', 'Agendar', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5h-2v6l5 3 1-1.7-4-2.3V7z'],
  ['quick-replies', 'Respostas rápidas', 'M4 4h16v12H7l-3 3V4zm3 3v2h10V7H7zm0 4v2h7v-2H7z'],
  ['open-number', 'Abrir número', 'M12 3c-4.97 0-9 3.36-9 7.5 0 2.2 1.15 4.18 2.97 5.54L5.2 20.4a.5.5 0 0 0 .72.57l4.2-2.28c.6.1 1.24.16 1.88.16 4.97 0 9-3.36 9-7.5S16.97 3 12 3z'],
  ['deleted-log', 'Mensagens apagadas', 'M4.5 7h15l-.9 13a2 2 0 0 1-2 1.9H7.4a2 2 0 0 1-2-1.9L4.5 7zM9 4.5h6V7H9V4.5z'],
  ['labels', 'Etiquetas', 'M2.5 12 12 2.5h7.5V10L10 19.5 2.5 12zm14-6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'],
  ['reports', 'Relatórios', 'M5 3h9l5 5v13H5V3zm8 1.5V9h4.5L13 4.5zM7.5 12h2v6h-2v-6zm3.5-2h2v8h-2v-8zm3.5 4h2v4h-2v-4z'],
  ['export-contacts', 'Exportar contatos', 'M12 3v10.6l3.3-3.3 1.4 1.4L12 17.4l-4.7-4.7 1.4-1.4L12 13.6V3zM5 19h14v2H5z'],
  ['export-chat', 'Exportar conversa', 'M4 4h11l5 5v11H4V4zm10 1.5V10h4.5L14 5.5zM7 12h10v1.6H7V12zm0 3.4h10V17H7v-1.6z'],
  ['contact-sound', 'Som por contato', 'M4 9v6h4l5 4V5L8 9H4zm13.5 3 3 3m0-3-3 3'],
  ['peek', 'Espiar sem ler', 'M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zm9.5 2.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z'],
  ['toggle-panel', 'Painel do Xtra', 'M4 4h7v16H4V4zm9 0h7v7h-7V4zm0 9h7v7h-7v-7z']
];

function actionButton([cmd, label, path]) {
  return on(U.el('button', { class: 'wx-dash-action', type: 'button' }, [
    U.el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>` }),
    U.el('span', {}, [S(label)])
  ]), () => WXtra.runCmd(cmd));
}

/**
 * Foto do proprio usuario, com a inicial da conta como reserva enquanto o
 * download nao volta (ou quando o perfil nao tem foto).
 */
async function paintAvatar(node) {
  const accounts = WXtra.state.accounts || [];
  const active = accounts.find((a) => a.id === WXtra.state.accountId) || accounts[0] || {};
  node.style.setProperty('--acc', active.color || 'var(--wx-accent)');
  node.textContent = String(active.name || '?').trim().slice(0, 1).toUpperCase();
  try {
    const me = WA.getMe();
    const pic = me ? await WA.getProfilePic(me) : '';
    if (pic && node.isConnected) {
      node.textContent = '';
      node.style.backgroundImage = `url("${pic}")`;
    }
  } catch (_) {}
}

function closeAccountMenu() {
  const menu = document.querySelector('.wx-dash-accmenu');
  if (menu) menu.remove();
  if (DASH._accClose) {
    document.removeEventListener('pointerdown', DASH._accClose, true);
    DASH._accClose = null;
  }
}

function openAccountMenu(anchor) {
  if (document.querySelector('.wx-dash-accmenu')) { closeAccountMenu(); return; }
  const accounts = WXtra.state.accounts || [];
  const menu = U.el('div', { class: 'wx-dash-accmenu' }, [
    ...accounts.map((acc) => on(U.el('button', {
      class: 'wx-dash-accitem' + (acc.id === WXtra.state.accountId ? ' on' : ''),
      type: 'button', style: { '--acc': acc.color || 'var(--wx-accent)' }
    }, [
      U.el('i', {}, [String(acc.name || '?').trim().slice(0, 1).toUpperCase()]),
      U.el('span', {}, [acc.name || acc.id]),
      acc.badge ? U.el('b', {}, [acc.badge > 99 ? '99+' : String(acc.badge)]) : null
    ]), () => { closeAccountMenu(); WXtra.invoke('accounts:switch', acc.id); })),
    U.el('div', { class: 'wx-dash-accsep' }),
    on(U.el('button', { class: 'wx-dash-accitem add', type: 'button' }, [
      U.el('i', {}, ['+']), U.el('span', {}, [S('Adicionar conta')])
    ]), addAccount)
  ]);
  anchor.appendChild(menu);
  // Fecha ao clicar fora, sem prender o clique da propria lista
  DASH._accClose = (event) => { if (!menu.contains(event.target) && !anchor.contains(event.target)) closeAccountMenu(); };
  setTimeout(() => document.addEventListener('pointerdown', DASH._accClose, true), 0);
}

async function addAccount() {
  closeAccountMenu();
  // `from` deixa registrado de onde saimos: enquanto o QR nao for lido, o aviso
  // no topo permite desistir e voltar para esta conta.
  const res = await WXtra.invoke('accounts:add', { from: WXtra.state.accountId });
  if (res && res.ok) {
    UI.toast(S('Conta criada — leia o QR code para conectar'));
    WXtra.invoke('accounts:switch', res.data.id);
  } else {
    UI.toast(S('Não foi possível criar a conta'), 'err');
  }
}

/**
 * Faixa no topo enquanto a conta nova nao conecta. A tela de QR do WhatsApp
 * ocupa a janela inteira e nao tem botao de voltar — sem isto o usuario fica
 * preso nela. Some sozinha quando a conta conecta (o main limpa o marcador).
 */
function pendingBar(text, label, onClick) {
  if (DASH._pendingBar) DASH._pendingBar.remove();
  DASH._pendingBar = U.el('div', { class: 'wx-pending' }, [
    U.el('span', {}, [text]),
    on(U.el('button', { class: 'wx-pending-btn', type: 'button' }, [label]), onClick)
  ]);
  UI.root.appendChild(DASH._pendingBar);
}

/**
 * Rede de seguranca para contas criadas antes deste marcador existir: se a
 * pagina esta na tela de login (QR em canvas, sem lista de conversas) e ha
 * outra conta configurada, oferece a volta — sem apagar nada.
 */
function offerSwitchBack(attempt) {
  const accounts = WXtra.state.accounts || [];
  const other = accounts.find((a) => a.id !== WXtra.state.accountId);
  if (!other) return;
  const loginScreen = !document.querySelector('#pane-side')
    && !!document.querySelector('canvas,input[type="tel"]');
  if (!loginScreen) {
    if ((attempt || 0) < 6) setTimeout(() => offerSwitchBack((attempt || 0) + 1), 2000);
    return;
  }
  pendingBar(S('Esta conta ainda não está conectada.'),
    S('Voltar para {name}').replace('{name}', other.name),
    () => WXtra.invoke('accounts:switch', other.id));
}

DASH.renderPending = function () {
  if (!UI.root) return;
  const pending = WXtra.state.pendingAccount;
  const mine = pending && pending.id === WXtra.state.accountId;
  if (DASH._pendingBar) { DASH._pendingBar.remove(); DASH._pendingBar = null; }
  if (!mine) { offerSwitchBack(0); return; }

  const accounts = WXtra.state.accounts || [];
  const back = accounts.find((a) => a.id === pending.from);
  pendingBar(
    S('Conta nova aguardando o QR code.'),
    back ? S('Cancelar e voltar para {name}').replace('{name}', back.name) : S('Cancelar'),
    async () => {
      const res = await WXtra.invoke('accounts:cancel-pending');
      if (!res || !res.ok) UI.toast(S('Não foi possível cancelar'), 'err');
    }
  );
};

/** Foto do perfil + "+" no lugar do antigo texto "Conta 1". */
function accountSwitcher() {
  const avatar = U.el('button', {
    class: 'wx-dash-avatar', type: 'button', 'data-dash': 'avatar',
    'aria-label': S('Trocar de conta')
  });
  const wrap = U.el('div', { class: 'wx-dash-acc' }, [
    on(avatar, () => openAccountMenu(wrap)),
    on(U.el('button', { class: 'wx-dash-add', type: 'button', 'aria-label': S('Adicionar conta') }, ['+']),
      addAccount)
  ]);
  paintAvatar(avatar);
  return wrap;
}

// ---------------------------------------------------------------------- widgets
/**
 * Cada bloco da dashboard e um widget com id proprio. A ordem e quais aparecem
 * ficam nas configuracoes do usuario — por isso a grade e uma lista plana, e
 * nao tres colunas fixas: assim reordenar e so mudar a ordem do array.
 */
const WIDGETS = [
  {
    id: 'chart',
    title: 'Atividade dos últimos 7 dias',
    build: () => U.el('section', { class: 'wx-dash-card' }, [
      U.el('header', {}, [
        U.el('h3', {}, [S('Atividade dos últimos 7 dias')]),
        U.el('span', { class: 'wx-dash-legend' }, [
          U.el('i', { class: 'in' }), S('recebidas'),
          U.el('i', { class: 'out' }), S('enviadas')
        ])
      ]),
      U.el('div', { class: 'wx-dash-chart', 'data-dash': 'chart' }),
      U.el('p', { class: 'wx-dash-note', 'data-dash': 'week' }, [''])
    ])
  },
  {
    id: 'calls-chart',
    title: 'Ligações dos últimos 7 dias',
    build: () => U.el('section', { class: 'wx-dash-card' }, [
      U.el('header', {}, [
        U.el('h3', {}, [S('Ligações dos últimos 7 dias')]),
        U.el('span', { class: 'wx-dash-legend' }, [
          U.el('i', { class: 'in' }), S('atendidas'),
          U.el('i', { class: 'miss' }), S('perdidas')
        ])
      ]),
      U.el('div', { class: 'wx-dash-chart', 'data-dash': 'calls-chart' }),
      U.el('p', { class: 'wx-dash-note', 'data-dash': 'calls-chart-note' }, [''])
    ])
  },
  {
    id: 'pending',
    title: 'Esperando resposta',
    build: () => card(S('Esperando resposta'), 'pending', S('ver não lidas'), () => {
      if (!clickNativeFilter('unread')) UI.toast(S('Filtro de não lidas não encontrado'));
    })
  },
  {
    id: 'calls',
    title: 'Ligações',
    build: () => {
      const node = card(S('Ligações'), 'calls', S('ver todas'), () => {
        if (!clickNativeFilter('navCalls')) UI.toast(S('Aba de ligações não encontrada'));
      });
      node.appendChild(U.el('p', { class: 'wx-dash-note', 'data-dash': 'calls-note' }, ['']));
      return node;
    }
  },
  {
    id: 'sched',
    title: 'Próximos agendamentos',
    build: () => card(S('Próximos agendamentos'), 'sched', S('ver todos'), () => {
      UI.togglePanel(true); UI.openTab('sched');
    })
  },
  { id: 'pinned', title: 'Fixadas', build: () => card(S('Fixadas'), 'pinned') },
  { id: 'muted', title: 'Silenciadas', build: () => card(S('Silenciadas'), 'muted') },
  {
    id: 'deleted',
    title: 'Apagadas recentemente',
    build: () => card(S('Apagadas recentemente'), 'deleted', S('ver todas'), () => {
      UI.togglePanel(true); UI.openTab('deleted');
    })
  },
  {
    id: 'actions',
    title: 'Ações rápidas',
    build: () => U.el('section', { class: 'wx-dash-card' }, [
      U.el('header', {}, [U.el('h3', {}, [S('Ações rápidas')])]),
      U.el('div', { class: 'wx-dash-actions' }, ACTIONS.map(actionButton))
    ])
  },
  {
    id: 'replies',
    title: 'Respostas rápidas',
    build: () => card(S('Respostas rápidas'), 'replies', S('gerenciar'), () => {
      UI.togglePanel(true); UI.openTab('qr');
    })
  },
  { id: 'labelled', title: 'Com etiqueta', build: () => card(S('Com etiqueta'), 'labelled') },
  { id: 'noted', title: 'Anotações', build: () => card(S('Anotações'), 'noted') },
  { id: 'groups-today', title: 'Grupos ativos hoje', build: () => card(S('Grupos ativos hoje'), 'groups-today') },
  {
    id: 'status',
    title: 'Status do sistema',
    build: () => card(S('Status do sistema'), 'status', null, null, 'wx-dash-status')
  }
];

const DEFAULT_LAYOUT = ['chart', 'pending', 'calls', 'calls-chart', 'sched', 'pinned', 'muted',
  'deleted', 'actions', 'replies', 'labelled', 'noted', 'groups-today', 'status'];

const COLUMNS = 6;          // a grade tem 6 colunas; cada widget ocupa de 1 a 6
const DEFAULT_SPAN = 2;

/**
 * Cada item guarda o widget e quantas colunas ele ocupa. Formatos antigos
 * (lista de ids) continuam validos — sao lidos com a largura padrao.
 */
function layout() {
  const saved = (WXtra.settings() || {}).dashboardWidgets;
  const list = Array.isArray(saved) && saved.length
    ? saved
    : DEFAULT_LAYOUT.map((id) => ({ id, span: DEFAULT_SPAN }));
  return list
    .map((item) => (typeof item === 'string' ? { id: item, span: DEFAULT_SPAN } : item))
    .filter((item) => item && WIDGETS.some((w) => w.id === item.id))
    .map((item) => ({
      id: item.id,
      span: Math.min(COLUMNS, Math.max(1, Number(item.span) || DEFAULT_SPAN))
    }));
}

function saveLayout(items) {
  // Aplica no estado local antes de persistir: `setSetting` volta pelo IPC e a
  // remontagem da grade acontece no mesmo instante do clique.
  if (WXtra.state.settings) WXtra.state.settings.dashboardWidgets = items;
  WXtra.setSetting({ dashboardWidgets: items });
}

function setSpan(id, span) {
  saveLayout(layout().map((item) => (item.id === id ? { id, span } : item)));
  rebuildGrid();
}

function buildGrid() {
  const grid = U.el('div', { class: 'wx-dash-grid' });
  for (const item of layout()) {
    const spec = WIDGETS.find((w) => w.id === item.id);
    if (!spec) continue;
    const node = spec.build();
    node.dataset.widget = item.id;
    node.dataset.span = item.span;
    node.style.gridColumn = 'span ' + item.span;
    node.insertBefore(editOverlay(item), node.firstChild);
    grid.appendChild(node);
  }
  return grid;
}

/** Alca de arrastar, largura em colunas e botao de remover (modo de edicao). */
function editOverlay(item) {
  const width = U.el('select', {
    class: 'wx-widget-span', title: S('Largura em colunas'),
    onchange: (e) => setSpan(item.id, Number(e.target.value))
  }, [1, 2, 3, 4, 5, 6].map((n) => U.el('option', {
    value: String(n), selected: n === item.span ? 'selected' : null
  }, [String(n)])));

  return U.el('div', { class: 'wx-widget-tools' }, [
    U.el('span', { class: 'wx-widget-grip', title: S('Arraste para reordenar') }, ['⠿']),
    width,
    U.el('span', {}, [S('colunas')]),
    on(U.el('button', { class: 'wx-widget-off', type: 'button', title: S('Remover da dashboard') }, ['✕']),
      () => {
        saveLayout(layout().filter((other) => other.id !== item.id));
        rebuildGrid();
      })
  ]);
}

function rebuildGrid() {
  const root = DASH._root;
  if (!root) return;
  const old = root.querySelector('.wx-dash-grid');
  const fresh = buildGrid();
  if (root.classList.contains('editing')) bindDrag(fresh);
  old.replaceWith(fresh);
  renderAddBar();
  DASH.refresh();
}

/** Reordenacao por arrastar; a ordem final vai direto para as configuracoes. */
function bindDrag(grid) {
  let dragged = null;
  for (const node of grid.children) {
    node.draggable = true;
    node.addEventListener('dragstart', (e) => {
      dragged = node;
      node.classList.add('dragging');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', node.dataset.widget); } catch (_) {}
    });
    node.addEventListener('dragend', () => {
      node.classList.remove('dragging');
      dragged = null;
      saveLayout(Array.from(grid.children)
        .map((n) => ({ id: n.dataset.widget, span: Number(n.dataset.span) || DEFAULT_SPAN })));
    });
    node.addEventListener('dragover', (e) => {
      if (!dragged || dragged === node) return;
      e.preventDefault();
      const rect = node.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      grid.insertBefore(dragged, after ? node.nextSibling : node);
    });
  }
}

/** Barra com os widgets desligados, para trazer de volta. */
function renderAddBar() {
  const root = DASH._root;
  if (!root) return;
  const bar = root.querySelector('.wx-widgets-bar');
  if (!bar) return;
  const active = layout();
  const hidden = WIDGETS.filter((w) => !active.some((item) => item.id === w.id));
  bar.innerHTML = '';
  if (!hidden.length) {
    bar.appendChild(U.el('span', { class: 'wx-dash-empty' }, [S('Todos os blocos estão na tela.')]));
    return;
  }
  bar.appendChild(U.el('span', {}, [S('Adicionar:')]));
  for (const spec of hidden) {
    bar.appendChild(on(U.el('button', { class: 'wx-chip-btn', type: 'button' }, ['+ ' + S(spec.title)]),
      () => { saveLayout(active.concat({ id: spec.id, span: DEFAULT_SPAN })); rebuildGrid(); }));
  }
}

DASH.toggleEditing = function () {
  const root = DASH._root;
  if (!root) return;
  const on2 = !root.classList.contains('editing');
  root.classList.toggle('editing', on2);
  const grid = root.querySelector('.wx-dash-grid');
  if (on2) bindDrag(grid);
  else for (const node of grid.children) node.draggable = false;
  renderAddBar();
};

function build() {
  const logo = F.brandLogoUrl ? F.brandLogoUrl() : '';
  const version = (window.__WXTRA_ASSETS__ && window.__WXTRA_ASSETS__.appVersion) || '';

  return U.el('div', { class: 'wx-dash' }, [
    U.el('header', { class: 'wx-dash-head' }, [
      logo ? U.el('img', { src: logo, alt: '', class: 'wx-dash-logo' }) : null,
      U.el('div', { class: 'wx-dash-title' }, [
        U.el('h2', {}, [
          WXtra.t('common.appName'),
          version ? U.el('span', { class: 'wx-dash-ver' }, ['v' + version]) : null
        ]),
        U.el('p', {}, [
          U.el('span', { 'data-dash': 'greeting' }, [greeting()]),
          U.el('span', { class: 'wx-dash-date' }, [today()])
        ])
      ]),
      U.el('div', { class: 'wx-dash-tags' }, [accountSwitcher()])
    ]),

    U.el('div', { class: 'wx-dash-stats' }, [
      statCard('unread', S('Não lidas'), S('em 0 conversas')),
      statCard('today', S('Ativas hoje'), S('conversas com mensagem')),
      statCard('received', S('Recebidas hoje'), S('registradas pelo Xtra')),
      statCard('sent', S('Enviadas hoje'), S('registradas pelo Xtra')),
      statCard('missed', S('Não atendidas'), S('ligações de hoje')),
      statCard('groups', S('Grupos'), S('0 conversas no total')),
      statCard('archived', S('Arquivadas'), S('fora da lista principal'))
    ]),

    // O controle de personalizacao mora junto do que ele edita, e nao no
    // cabecalho de identidade da conta.
    U.el('div', { class: 'wx-dash-toolbar' }, [
      on(U.el('button', { class: 'wx-dash-edit', type: 'button' }, [
        U.el('i', { html: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 6h10v2H4V6zm12 0h4v2h-4V6zM4 11h4v2H4v-2zm6 0h10v2H10v-2zM4 16h10v2H4v-2zm12 0h4v2h-4v-2z"/></svg>' }),
        U.el('span', {}, [S('Personalizar')])
      ]), () => DASH.toggleEditing())
    ]),
    // Nome proprio: `wx-dash-add` ja e o botao "+" de nova conta no cabecalho
    U.el('div', { class: 'wx-widgets-bar' }),
    buildGrid(),

    U.el('footer', { class: 'wx-dash-foot' }, [
      U.el('div', { class: 'wx-dash-keys' }, [
        ['Ctrl + Shift + P', S('Painel')],
        ['Ctrl + Shift + B', S('Envio em massa')],
        ['Ctrl + Shift + S', S('Agendar')],
        ['Ctrl + Shift + O', S('Abrir conversa')]
      ].map(([keys, label]) => U.el('span', {}, [U.el('kbd', {}, [keys]), label]))),
      U.el('div', { class: 'wx-dash-credit' }, [
        S('Desenvolvido com ❤️ por Vinicius Rossi') + ' · ',
        on(U.el('a', { href: '#', class: 'wx-dash-link' }, ['GitHub']),
          () => WXtra.invoke('shell:open-external', 'https://github.com/devbyrossi'))
      ])
    ])
  ]);
}

function set(root, key, value) {
  const node = root.querySelector(`[data-dash="${key}"]`);
  if (node) node.textContent = String(value);
}

function fillList(root, key, items, empty) {
  const holder = root.querySelector(`[data-dash="${key}"]`);
  if (!holder) return;
  holder.innerHTML = '';
  if (!items.length) {
    holder.appendChild(U.el('p', { class: 'wx-dash-empty' }, [empty]));
    return;
  }
  for (const item of items) holder.appendChild(item);
}

function row(title, meta, body, onClick, badge) {
  const node = U.el('div', { class: 'wx-dash-row' + (onClick ? ' clickable' : '') }, [
    U.el('div', { class: 'wx-dash-row-top' }, [
      U.el('strong', {}, [title]),
      badge ? U.el('b', { class: 'wx-dash-badge' }, [String(badge)]) : null,
      U.el('span', {}, [meta])
    ]),
    body ? U.el('p', {}, [body]) : null
  ]);
  return onClick ? on(node, onClick) : node;
}

/**
 * Sete baldes de um dia terminando hoje. Serve tanto para mensagens quanto para
 * ligacoes — muda so o que e contado em cada balde.
 */
function weekBuckets() {
  const start = new Date(startOfDay());
  start.setDate(start.getDate() - 6);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const at = new Date(start);
    at.setDate(at.getDate() + i);
    days.push({ at: at.getTime(), a: 0, b: 0 });
  }
  return days;
}

function slotFor(days, t) {
  let slot = days.length - 1;
  while (slot > 0 && t < days[slot].at) slot--;
  return t >= days[0].at ? days[slot] : null;
}

/** Barras empilhadas por dia; a escala e o maior total da semana. */
function renderChart(root, days, key, classes) {
  const holder = root.querySelector(`[data-dash="${key || 'chart'}"]`);
  if (!holder) return;
  holder.innerHTML = '';
  // Sem historico gravado nao ha o que desenhar: barras zeradas parecem defeito.
  if (!days.some((d) => d.received + d.sent > 0)) {
    holder.classList.add('empty');
    holder.appendChild(U.el('p', { class: 'wx-dash-empty' }, [
      S('Ainda sem histórico. O Xtra grava as mensagens conforme elas chegam — volte aqui depois de usar o app por um tempo.')
    ]));
    return;
  }
  holder.classList.remove('empty');
  const [top, bottom] = classes || ['out', 'in'];
  const peak = Math.max(1, ...days.map((d) => d.received + d.sent));
  for (const day of days) {
    const date = new Date(day.at);
    const total = day.received + day.sent;
    holder.appendChild(U.el('div', { class: 'wx-dash-bar', title: `${total}` }, [
      U.el('div', { class: 'wx-dash-bar-stack' }, [
        U.el('i', { class: top, style: { height: (day.sent / peak * 100) + '%' } }),
        U.el('i', { class: bottom, style: { height: (day.received / peak * 100) + '%' } })
      ]),
      U.el('span', {}, [total ? String(total) : '']),
      U.el('small', {}, [date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)])
    ]));
  }
}

function statusRow(label, value, tone) {
  return U.el('div', { class: 'wx-dash-status-row' }, [
    U.el('span', {}, [label]),
    U.el('b', { class: tone ? 'tone-' + tone : '' }, [value])
  ]);
}

DASH.refresh = async function () {
  const root = DASH._root;
  if (!root || !root.isConnected) return;

  const numbers = chatNumbers();
  set(root, 'unread', numbers.unread);
  set(root, 'unread-hint', S('em {n} conversas').replace('{n}', numbers.unreadChats));
  set(root, 'today', numbers.activeToday);
  set(root, 'groups', numbers.groups);
  set(root, 'groups-hint', S('{n} conversas no total').replace('{n}', numbers.total));
  set(root, 'archived', numbers.archived);
  set(root, 'greeting', greeting());

  const avatar = root.querySelector('[data-dash="avatar"]');
  if (avatar && !avatar.style.backgroundImage) paintAvatar(avatar);

  const open = (chat) => () => WA.openChat(chat.id);

  fillList(root, 'pending', numbers.pending.slice(0, 5).map((chat) => row(
    chat.name, chat.t ? U.fmtDate(chat.t) : '', null, open(chat), chat.count
  )), S('Nenhuma conversa esperando resposta.'));

  // Ligacoes: lista das ultimas, grafico da semana e o resumo do dia
  const calls = WA.recentCalls(200);
  const from = startOfDay();
  const today = calls.filter((c) => c.t >= from);

  // Reaproveita o mesmo desenho de barras: `received` = atendidas, `sent` =
  // perdidas, so trocando as classes de cor.
  const callDays = weekBuckets().map((d) => ({ at: d.at, received: 0, sent: 0 }));
  for (const call of calls) {
    const slot = slotFor(callDays, call.t);
    if (!slot) continue;
    if (call.outcome === 'Missed' || call.outcome === 'Failed') slot.sent++;
    else slot.received++;
  }
  renderChart(root, callDays, 'calls-chart', ['miss', 'in']);
  const weekCalls = callDays.reduce((sum, d) => sum + d.received + d.sent, 0);
  const weekMissed = callDays.reduce((sum, d) => sum + d.sent, 0);
  set(root, 'calls-chart-note', weekCalls
    ? S('Semana: {n} ligações · {m} não atendidas').replace('{n}', weekCalls).replace('{m}', weekMissed)
    : '');
  const missedToday = today.filter((c) => c.outcome === 'Missed').length;
  const spoken = today.reduce((sum, c) => sum + (c.duration || 0), 0);
  set(root, 'missed', missedToday);
  fillList(root, 'calls', calls.slice(0, 5).map(callRow), S('Nenhuma ligação registrada.'));
  set(root, 'calls-note', today.length
    ? S('Hoje: {n} ligações · {m} min falados')
      .replace('{n}', today.length)
      .replace('{m}', Math.round(spoken / 60))
    : '');

  fillList(root, 'groups-today', numbers.activeGroups.slice(0, 4).map((chat) => row(
    chat.name, U.fmtDate(chat.t), null, open(chat), chat.count || 0
  )), S('Nenhum grupo movimentado hoje.'));

  fillList(root, 'pinned', numbers.pinned.slice(0, 5).map((chat) => row(
    chat.name, chat.t ? U.fmtDate(chat.t) : '', null, open(chat), chat.count || 0
  )), S('Nenhuma conversa fixada.'));

  // Silenciadas com nao lidas primeiro: e o que costuma ficar esquecido
  fillList(root, 'muted', numbers.muted.slice(0, 5).map((chat) => row(
    chat.name, chat.t ? U.fmtDate(chat.t) : '', null, open(chat), chat.count || 0
  )), S('Nenhuma conversa silenciada.'));

  fillList(root, 'labelled', numbers.labelled.slice(0, 5).map((chat) => {
    const node = row(chat.name, chat.t ? U.fmtDate(chat.t) : '', null, open(chat));
    // Clicar na etiqueta filtra a lista por ela, em vez de abrir a conversa
    node.appendChild(U.el('div', { class: 'wx-dash-tagline' }, chat.tags.map((tag) => on(U.el('span', {
      class: 'wx-dash-tag clickable', style: { '--tag': tag.color || 'var(--wx-accent)' },
      title: S('Filtrar a lista por esta etiqueta')
    }, [tag.name]), () => WXtra.tools.applyLabelFilter(tag.id)))));
    return node;
  }), S('Nenhuma conversa etiquetada.'));

  fillList(root, 'noted', numbers.noted.slice(0, 4).map((chat) => row(
    chat.name, chat.t ? U.fmtDate(chat.t) : '', chat.note, open(chat)
  )), S('Nenhuma anotação.'));

  const replies = (WXtra.state.quickReplies || []).slice(0, 5);
  fillList(root, 'replies', replies.map((r) => row(
    '/' + (r.shortcut || r.key || ''), '', r.text || '', () => {
      UI.togglePanel(true); UI.openTab('qr');
    }
  )), S('Nenhuma resposta rápida cadastrada.'));

  const summary = await WXtra.invoke('db:summary', { since: startOfDay(), days: CHART_DAYS });
  if (summary && summary.ok) {
    set(root, 'received', summary.data.received);
    set(root, 'sent', summary.data.sent);
    const days = summary.data.days || [];
    renderChart(root, days);
    // Leitura rapida da semana, logo abaixo das barras
    const totalIn = days.reduce((sum, d) => sum + d.received, 0);
    const totalOut = days.reduce((sum, d) => sum + d.sent, 0);
    const peak = days.reduce((best, d) => (d.received + d.sent > best.received + best.sent ? d : best),
      days[0] || { at: Date.now(), received: 0, sent: 0 });
    const peakDay = new Date(peak.at).toLocaleDateString(undefined, { weekday: 'long' });
    set(root, 'week', totalIn + totalOut === 0 ? ''
      : S('Semana: {in} recebidas · {out} enviadas · média {avg}/dia · pico {day}')
        .replace('{in}', totalIn)
        .replace('{out}', totalOut)
        .replace('{avg}', Math.round((totalIn + totalOut) / Math.max(1, days.length)))
        .replace('{day}', peakDay));
  }

  const sched = await WXtra.invoke('sched:list');
  const jobs = ((sched && sched.ok ? sched.data : []) || [])
    .filter((j) => j.status === 'pending' || j.status === 'sending')
    .sort((a, b) => a.runAt - b.runAt);
  fillList(root, 'sched', jobs.slice(0, 4).map((j) => row(
    j.chatName || j.chatId, U.fmtDate(j.runAt), j.text, () => WA.openChat(j.chatId)
  )), S('Nada agendado.'));

  const deleted = await WXtra.invoke('db:list-deleted', { limit: 12 });
  const items = ((deleted && deleted.ok ? deleted.data.items : []) || [])
    // Registros antigos de status ficaram no banco; eles nao tem conversa para
    // abrir e o clique nao fazia nada.
    .filter((m) => m.chatId && !String(m.chatId).includes('status@broadcast'))
    .slice(0, 5);
  fillList(root, 'deleted', items.map((m) => row(
    m.chatName || m.chatId,
    U.fmtDate(m.deletedAt || m.t),
    m.body || S('(sem texto)'),
    // Vai ate a mensagem, e nao so ate a conversa
    () => WA.openChatAtMessage(m.chatId, m.id)
  )), S('Nenhuma mensagem apagada capturada.'));

  const stats = await WXtra.invoke('db:stats', {});
  const settings = WXtra.settings() || {};
  const holder = root.querySelector('[data-dash="status"]');
  if (holder) {
    const data = (stats && stats.ok ? stats.data : {}) || {};
    holder.innerHTML = '';
    [
      statusRow(S('Mensagens guardadas'), String(data.cached || 0)),
      statusRow(S('Apagadas capturadas'), String(data.deleted || 0)),
      statusRow(S('Espaço em disco'), bytes(data.bytes)),
      statusRow(S('Agendamentos pendentes'), String(jobs.length), jobs.length ? 'on' : null),
      statusRow(S('Respostas rápidas'), String((WXtra.state.quickReplies || []).length)),
      statusRow(S('Etiquetas'), String((WXtra.state.labels || []).length)),
      statusRow(S('Auto resposta'), settings.autoReplyEnabled
        ? S('ativa ({n} regras)').replace('{n}', (settings.autoReplyRules || []).length)
        : S('desativada'),
      settings.autoReplyEnabled ? 'on' : 'off'),
      statusRow(S('Modo privacidade'), settings.blurMessages ? S('ativo') : S('desativado'),
        settings.blurMessages ? 'on' : 'off'),
      statusRow(S('Motor wa-js'), WA.hasWPP() ? S('conectado') : S('indisponível'),
        WA.hasWPP() ? 'on' : 'off')
    ].forEach((node) => holder.appendChild(node));
  }
};

/**
 * `card` e o cartao nativo de boas-vindas encontrado pelo vigia de banners. A
 * dashboard entra no painel inteiro, e nao dentro do cartao: o cartao tem
 * largura fixa e o espaco util e a area toda a direita da lista de conversas.
 */
function paneOf(card) {
  // O painel da direita e o ancestral mais externo que tem a altura cheia e
  // ainda NAO contem a lista de conversas — essa e a trava que impede a
  // dashboard de comer a interface inteira. So a largura nao basta: o titulo do
  // cartao tambem e um bloco largo.
  const side = document.querySelector('#pane-side');
  const fits = (node) => {
    const rect = node.getBoundingClientRect();
    return rect.height >= innerHeight * 0.9
      && rect.width >= innerWidth * 0.35 && rect.width <= innerWidth * 0.95;
  };
  let found = null;
  let node = card;
  for (let i = 0; i < 12 && node; i++) {
    if (node === document.body || node.id === 'app') break;
    if (side && node.contains(side)) break;
    // O proprio ponto de partida conta: quando a area esta vazia, ele ja e o
    // painel, e comecar pelo pai passaria direto por ele.
    if (fits(node)) found = node;
    node = node.parentElement;
  }
  return found;
}

/**
 * Ancora sem depender de nenhum texto ou cartao do WhatsApp: o ponto central da
 * area a direita da lista de conversas. A tela inicial deles ja mudou de
 * "baixe o app" para o convite de ligacoes, e amarrar a dashboard a esse
 * conteudo quebrava a cada troca.
 */
function anchorFromPoint() {
  const side = document.querySelector('#pane-side');
  const left = side ? side.getBoundingClientRect().right : 0;
  const node = document.elementFromPoint(
    Math.round(left + (innerWidth - left) / 2),
    Math.round(innerHeight / 2)
  );
  if (!node || (UI.root && UI.root.contains(node))) return null;
  return node;
}

function mount(card) {
  // Ja montada: nunca reexecutar a busca do painel. Com os filhos nativos
  // escondidos o layout encolhe, e uma segunda busca acabaria escolhendo um
  // ancestral maior — foi assim que a dashboard chegou a cobrir a tela toda.
  if (DASH._root && DASH._root.isConnected) { DASH.refresh(); return true; }

  const pane = paneOf(card);
  if (!pane) return false;

  DASH.close();
  pane.classList.add('wx-dash-host');
  DASH._root = build();
  pane.appendChild(DASH._root);

  DASH.refresh();
  if (!DASH._timer) DASH._timer = U.every(() => DASH.refresh(), REFRESH_MS);
  // Abrir uma conversa monta o #main dentro do mesmo painel. Como a dashboard
  // esconde os filhos nativos do container, sem esta vigia a conversa ficaria
  // invisivel atras dela.
  if (!DASH._watch) {
    DASH._watch = setInterval(() => {
      if (document.querySelector('#main')) DASH.close();
    }, 200);
  }
  return true;
}

/**
 * Cartao de apresentacao do WhatsApp na area sem conversa aberta — hoje o
 * convite de ligacoes, antes o "baixe o app". Achado por geometria, e nao pelo
 * texto: o conteudo deles muda de tempos em tempos e amarrar a marca do Xtra a
 * uma frase especifica ja quebrou uma vez.
 */
function introCardIn(pane) {
  const paneRect = pane.getBoundingClientRect();
  let best = null;
  for (const node of pane.querySelectorAll('div,section')) {
    if (node.closest('#wxtra-root') || node.classList.contains('wx-welcome')) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width < 260 || rect.width > 620) continue;
    if (rect.height < 200 || rect.height > 720) continue;
    if (rect.top < paneRect.top || rect.bottom > paneRect.bottom) continue;
    if (!node.querySelector('button,[role="button"],a')) continue;
    // O menor bloco que ainda cumpre tudo e o cartao, nao o container dele
    const area = rect.width * rect.height;
    if (!best || area < best.area) best = { node, area };
  }
  return best ? best.node : null;
}

/**
 * Reaproveita as classes `wx-brand-*` do cartao antigo: e o visual que ja
 * estava afinado com o do WhatsApp. Sem fundo nem borda proprios — o container
 * nativo em volta ja e o cartao, e desenhar outro criava cartao dentro cartao.
 */
/**
 * O cartao e estreito (~300px), entao tudo empilhado no centro vira uma coluna
 * de blocos soltos. Aqui o miolo e uma lista de acoes de duas colunas — rotulo
 * a esquerda, atalho a direita — que alinha o texto e, de quebra, funciona:
 * cada linha executa o comando. O botao primario fica sozinho embaixo e o
 * GitHub desce para o rodape, para nao competir com ele.
 */
const WELCOME_ROWS = ['toggle-panel', 'bulk', 'schedule', 'open-number'];
// "Shift" por extenso: o simbolo ⇧ nao e obvio para quem nao mexe com atalhos
const WELCOME_KEYS = {
  'toggle-panel': 'Ctrl Shift P',
  bulk: 'Ctrl Shift B',
  schedule: 'Ctrl Shift S',
  'open-number': 'Ctrl Shift O'
};

function welcomeRow(cmd) {
  const spec = ACTIONS.find((a) => a[0] === cmd);
  if (!spec) return null;
  return on(U.el('button', { class: 'wx-welcome-row', type: 'button' }, [
    U.el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${spec[2]}"/></svg>` }),
    U.el('span', {}, [S(spec[1])]),
    U.el('kbd', {}, (WELCOME_KEYS[cmd] || '').split(' ').map((key) => U.el('b', {}, [key])))
  ]), () => WXtra.runCmd(cmd));
}

function welcomeCard() {
  const logo = F.brandLogoUrl ? F.brandLogoUrl() : '';
  return U.el('div', { class: 'wx-welcome' }, [
    U.el('header', {}, [
      logo ? U.el('img', { src: logo, alt: '', class: 'wx-welcome-logo' }) : null,
      U.el('h2', {}, [WXtra.t('common.appName')]),
      U.el('p', {}, [S('Mais privacidade, produtividade e controle nas suas conversas.')])
    ]),
    U.el('nav', {}, WELCOME_ROWS.map(welcomeRow)),
    on(U.el('button', { class: 'wx-welcome-btn', type: 'button' }, [S('Abrir dashboard')]),
      () => DASH.open()),
    U.el('footer', {}, [
      S('por Vinicius Rossi') + ' · ',
      on(U.el('a', { href: '#' }, ['GitHub']),
        () => WXtra.invoke('shell:open-external', 'https://github.com/devbyrossi'))
    ])
  ]);
}

/**
 * Troca o cartao nativo pelo do Xtra, mantendo o resto da tela (os atalhos de
 * enviar documento, adicionar contato etc. continuam la).
 */
DASH.mountWelcome = function () {
  if (!document.querySelector('#pane-side')) return false; // login: nada a substituir
  if (document.querySelector('#main')) return false;
  if (DASH._root && DASH._root.isConnected) return false; // dashboard no lugar
  const existing = document.querySelector('.wx-welcome');
  if (existing && existing.isConnected) return true;

  const anchor = anchorFromPoint();
  const pane = anchor ? paneOf(anchor) : null;
  if (!pane) return false;
  const card = introCardIn(pane);
  if (!card) return false;

  card.classList.add('wx-intro-hidden');
  card.insertAdjacentElement('afterend', welcomeCard());
  return true;
};

/**
 * Botao de inicio da barra lateral: fecha a conversa aberta e troca a tela de
 * boas-vindas pela dashboard. Fora daqui o WhatsApp segue com a tela dele.
 */
DASH.open = async function () {
  if (DASH._root && DASH._root.isConnected) { DASH.refresh(); return true; }
  await WA.closeChat();
  const anchor = await U.waitFor(() => {
    const mounted = document.querySelector('.wx-dash');
    if (mounted) return mounted;
    // Enquanto a conversa nao fecha, o painel ainda e o #main
    if (document.querySelector('#main')) return null;
    return anchorFromPoint();
  }, 5000, 120);

  if (!anchor) { UI.toast(S('Não foi possível abrir a dashboard')); return false; }
  if (anchor.classList.contains('wx-dash')) { DASH.refresh(); return true; }
  return mount(anchor);
};

/** Devolve a tela nativa e desfaz qualquer resto de montagem anterior. */
DASH.close = function () {
  if (DASH._root) DASH._root.remove();
  DASH._root = null;
  document.querySelectorAll('.wx-dash-host').forEach((n) => n.classList.remove('wx-dash-host'));
  document.querySelectorAll('.wx-dash').forEach((n) => n.remove());
  if (DASH._timer) { clearInterval(DASH._timer); DASH._timer = null; }
  if (DASH._watch) { clearInterval(DASH._watch); DASH._watch = null; }
};
