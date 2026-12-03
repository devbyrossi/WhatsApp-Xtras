/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// Integracao com a barra de navegacao nativa do WhatsApp Web.
// Em vez de uma barra propria ou de um botao flutuante, clonamos um item real
// da navegacao para herdar o estilo e trocamos o conteudo.
// ---------------------------------------------------------------------------
const NAV = WXtra.nav = {};

// Logo branco da marca, entregue pelo preload como data-URL (a pagina do
// WhatsApp nao tem acesso ao disco). Vazio se o arquivo faltar: nesse caso o
// botao cai no icone SVG de reserva.
const BRAND_LOGO = (window.__WXTRA_ASSETS__ && window.__WXTRA_ASSETS__.navLogoDataUrl)
  || (window.wxtraBridge && window.wxtraBridge.navLogoDataUrl) || '';

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.75" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  eyeOff: '<path d="m3 3 18 18M10.6 6.15A10.5 10.5 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.35 3.1M6.1 6.6C3.75 8.45 2.5 12 2.5 12s3.5 6 9.5 6c1.35 0 2.55-.3 3.6-.78M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  trash: '<path d="M4.5 7h15M9 7V4.5h6V7m2.5 0-.75 12a2 2 0 0 1-2 1.9h-5.5a2 2 0 0 1-2-1.9L6.5 7M10 10.5v6.5m4-6.5v6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm1-13h-2v6l5 3 1-1.7-4-2.3V7z"/>',
  megaphone: '<path fill="currentColor" d="M18 3v18l-9-4.5V17a3 3 0 0 1-6 0v-3H2V9h7l9-6zm-9 8H5v2h4v-2z"/>',
  bell: '<path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22zm7-6v-5a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/>',
  bolt: '<path fill="currentColor" d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13l0-8z"/>',
  chart: '<path fill="currentColor" d="M5 3h9l5 5v13H5V3zm8 1.5V9h4.5L13 4.5zM7.5 12h2v6h-2v-6zm3.5-2h2v8h-2v-8zm3.5 4h2v4h-2v-4z"/>',
  gear: '<path fill="currentColor" d="M19.1 12.9a7 7 0 0 0 0-1.8l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.5-.9L14.8 3H10l-.4 2.6c-.5.2-1 .5-1.5.9l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 1.8l-2 1.6 2 3.4 2.4-1c.5.4 1 .7 1.5.9L10 21h4.8l.4-2.6c.5-.2 1-.5 1.5-.9l2.4 1 2-3.4-2-1.6zM12.4 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>',
  lock: '<path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2zM9 7a3 3 0 0 1 6 0v2H9V7zm3 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/>',
  download: '<path fill="currentColor" d="M12 3v10.6l3.3-3.3 1.4 1.4L12 17.4l-4.7-4.7 1.4-1.4L12 13.6V3h0zM5 19h14v2H5z"/>',
  hash: '<path fill="currentColor" d="M9.5 3 8.8 7H5.2l-.3 2h3.6l-.7 4H4.2l-.3 2h3.6L6.8 19h2l.7-4h4l-.7 4h2l.7-4h3.6l.3-2h-3.6l.7-4h3.6l.3-2h-3.6l.7-4h-2l-.7 4h-4l.7-4h-2zm.4 6h4l-.7 4h-4l.7-4z"/>',
  tag: '<path fill="currentColor" d="M12.4 3H5a2 2 0 0 0-2 2v7.4c0 .53.21 1.04.59 1.42l7.6 7.6a2 2 0 0 0 2.82 0l7.4-7.4a2 2 0 0 0 0-2.82l-7.6-7.6A2 2 0 0 0 12.4 3zM7.5 9A1.5 1.5 0 1 1 9 7.5 1.5 1.5 0 0 1 7.5 9z"/>',
  note: '<path fill="currentColor" d="M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm10 1.5V10h4.5L14 5.5zM7 12h10v1.6H7V12zm0 3.4h10V17H7v-1.6z"/>',
  home: '<path fill="currentColor" d="M12 3.2 3 10.5V21h6.5v-5.6h5V21H21V10.5L12 3.2zm0 2.57 7 5.68V19h-2.5v-5.6h-9V19H5v-7.55l7-5.68z"/>',
  // Balao de conversa com "+": iniciar conversa com um numero novo
  newChat: '<path fill="currentColor" d="M12 3c-4.97 0-9 3.36-9 7.5 0 2.2 1.15 4.18 2.97 5.54L5.2 20.4a.5.5 0 0 0 .72.57l4.2-2.28c.6.1 1.24.16 1.88.16 4.97 0 9-3.36 9-7.5S16.97 3 12 3zm1 8.5v2.5h-2v-2.5H8.5v-2H11V7h2v2.5h2.5v2H13z"/>'
};

function svg(pathHtml, size) {
  return `<svg viewBox="0 0 24 24" width="${size || 24}" height="${size || 24}" aria-hidden="true">${pathHtml}</svg>`;
}
NAV.svg = svg;
NAV.ICONS = ICONS;

// --------------------------------------------------------------------------- localizar a barra
function labelOf(node) {
  return node.getAttribute('aria-label') || node.getAttribute('title') || node.getAttribute('data-tab') || '';
}

function isNavLabel(text) {
  if (!text || text.length > 40) return false;
  return WXtra.matchesNative(text, 'navigation');
}

/**
 * Ancestral mais profundo que contem pelo menos dois dos nos informados.
 * E assim que descobrimos qual container agrupa os botoes — a estrutura muda
 * entre builds, mas "o pai comum dos botoes" continua valendo.
 */
NAV.commonGroup = function (nodes) {
  if (!nodes || nodes.length < 2) return null;
  let node = nodes[0];
  while (node && node.parentElement && node !== document.body) {
    node = node.parentElement;
    const inside = nodes.filter((n) => node.contains(n)).length;
    if (inside >= 2) return node;
  }
  return null;
};

/** Sobe a partir de `node` ate o elemento que e filho direto de `parent`. */
NAV.childOf = function (node, parent) {
  let cur = node;
  while (cur && cur.parentElement && cur.parentElement !== parent) cur = cur.parentElement;
  return (cur && cur.parentElement === parent) ? cur : node;
};

/**
 * Acha a barra de navegacao pela semantica dos botoes, nao pela estrutura:
 * localiza os botoes cujo rotulo e de navegacao e pega o pai comum deles.
 */
function findNav() {
  const all = Array.from(document.querySelectorAll('button,[role="button"],[role="tab"],[role="listitem"]'));
  const marks = all.filter((n) => isNavLabel(labelOf(n)));
  const list = NAV.commonGroup(marks);
  if (!list) return null;

  /*
   * Nao clone o primeiro atalho da barra: normalmente ele e "Conversas",
   * que esta selecionado e pode carregar o fundo circular e o indicador
   * verde de mensagens. Os tres atalhos do Xtra precisam nascer de um item
   * neutro, identico aos demais botoes padrao.
   */
  const neutral = marks.filter((node) => {
    const item = NAV.childOf(node, list);
    return node.getAttribute('aria-selected') !== 'true'
      && node.getAttribute('aria-current') !== 'page'
      && item.getAttribute('aria-selected') !== 'true'
      && item.getAttribute('aria-current') !== 'page';
  });
  const sample = neutral.find((node) => WXtra.matchesNative(labelOf(node), 'navCalls'))
    || neutral[0]
    || marks[0];
  return { root: list, list, sample, item: NAV.childOf(sample, list) };
}

// --------------------------------------------------------------------------- criar item
/**
 * Clona um elemento real do WhatsApp para herdar as classes (que sao hashes
 * gerados no build) e troca somente o conteudo: o icone vira o nosso e todo
 * resto herdado — contadores, rotulos, marcacoes de selecao — e removido.
 */
/**
 * Clique por delegacao em fase de captura no document.
 *
 * Os handlers do WhatsApp (React) rodam em captura nos containers da barra e
 * chegam a interromper a propagacao, entao um `onclick` no proprio elemento
 * nunca dispara. Captura no document roda antes de todos eles.
 */
const CLICKS = new WeakMap();
let delegateReady = false;

function ensureDelegate() {
  if (delegateReady) return;
  delegateReady = true;
  document.addEventListener('click', (e) => {
    // O WhatsApp dispara um clique sintetico no primeiro item da barra durante
    // a inicializacao (ele ativa a aba de conversas assim). Como os itens do
    // Xtra convivem na mesma lista, esse clique acionava um deles sozinho.
    if (!e.isTrusted) return;
    const node = e.target && e.target.closest && e.target.closest('[data-wx-click]');
    if (!node) return;
    const fn = CLICKS.get(node);
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    try { fn(e, node); } catch (err) { console.warn('[WA X] clique falhou:', err.message); }
  }, true);
}

NAV.bindClick = function (node, fn) {
  ensureDelegate();
  node.dataset.wxClick = '1';
  node.style.cursor = 'pointer';
  CLICKS.set(node, fn);
  return node;
};

/**
 * Desenho do icone: um PNG da marca (iconImg) ou um path SVG monocromatico.
 * O PNG e usado so no botao do proprio app; os demais continuam em SVG para
 * herdar a cor do WhatsApp via currentColor.
 */
function iconMarkup({ icon, iconImg }, size) {
  if (iconImg) {
    // O PNG funciona como mascara: assim o desenho original e preservado,
    // mas recebe exatamente a mesma cor CSS dos icones nativos.
    return `<span aria-hidden="true" class="wx-nav-logo" style="--wx-nav-logo-image:url('${iconImg}')"></span>`;
  }
  return svg(icon, size);
}
NAV.iconMarkup = iconMarkup;

NAV.cloneButton = function (template, { title, icon, iconImg, size, onClick, tipPlacement }) {
  const node = template.cloneNode(true);

  // Estados e identificadores herdados do modelo
  for (const n of [node, ...node.querySelectorAll('*')]) {
    n.removeAttribute('aria-selected');
    n.removeAttribute('data-tab');
    n.removeAttribute('data-icon');
    n.removeAttribute('data-testid');
    n.removeAttribute('id');
    n.removeAttribute('href');
    n.removeAttribute('aria-expanded');
    n.removeAttribute('aria-haspopup');
    // O template pode trazer o title do botao original; sem limpar, apareceria
    // a dica do navegador com o texto errado por cima da nossa.
    n.removeAttribute('title');
  }

  /*
   * Troca APENAS o desenho, no lugar exato do svg do modelo.
   *
   * A versao anterior procurava o primeiro <span> que contivesse um svg e
   * substituia o innerHTML dele. Acontece que, no modelo do WhatsApp, esse
   * span ENVOLVE o <button> — trocar o innerHTML destruia o botao junto. Os
   * atributos (aria-label, title) e os ouvintes da dica acabavam gravados num
   * no que ja nao estava mais na arvore, e por isso a legenda nunca aparecia.
   */
  const oldSvg = node.querySelector('svg');
  const holder = U.el('span');
  holder.innerHTML = iconMarkup({ icon, iconImg }, size || 24);
  const drawing = holder.firstElementChild;

  if (oldSvg && drawing) {
    const iconWrap = oldSvg.parentElement;
    // O atalho da marca precisa ficar completamente separado do SVG nativo.
    // Alguns builds deixam um segundo SVG decorativo no clone; sobreposto ao
    // PNG ele aparecia como um risco escuro no meio do logo.
    if (iconImg) {
      const shell = U.el('span', { class: 'wx-nav-logo-shell' });
      shell.appendChild(drawing);
      oldSvg.replaceWith(shell);
      for (const leftover of Array.from(node.querySelectorAll('svg'))) leftover.remove();
    } else {
      oldSvg.replaceWith(drawing);
    }
    if (iconWrap) iconWrap.setAttribute('aria-hidden', 'true');
  } else {
    // Modelo sem svg: cai no comportamento antigo, no span mais interno
    const span = Array.from(node.querySelectorAll('span')).pop();
    (span || node).innerHTML = iconMarkup({ icon, iconImg }, size || 24);
  }

  // Qualquer no que sobrou com texto (contador "16", rotulo, etc.) sai fora
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const junk = [];
  while (walker.nextNode()) if (String(walker.currentNode.nodeValue).trim()) junk.push(walker.currentNode);
  for (const t of junk) t.parentNode && t.parentNode.removeChild(t);

  // E os wrappers de badge que o WhatsApp usa (ficam vazios apos a limpeza).
  // Quem contem o desenho (svg do icone ou img da marca) fica de fora.
  for (const n of Array.from(node.querySelectorAll('span,div'))) {
    if (n.matches('.wx-nav-logo') || n.querySelector('svg,img,.wx-nav-logo')) continue;
    if (!n.children.length && !n.textContent.trim()) n.remove();
  }

  // O alvo dos atributos so pode ser resolvido DEPOIS da troca do icone: antes
  // disso corriamos o risco de apontar para um botao que a troca removeu.
  let target = node.matches('button,[role="button"]')
    ? node
    : node.querySelector('button,[role="button"]');
  if (!target || !node.contains(target)) target = node;

  target.setAttribute('aria-label', title);
  // Nao use `title`: o navegador pode desenhar uma segunda dica escura sobre
  // a nossa. `aria-label` preserva o nome acessivel sem produzir esse balão.
  target.removeAttribute('title');
  UI.attachTip(target, title, tipPlacement);
  NAV.bindClick(node, onClick);

  return node;
};

function makeItem({ id, title, icon, iconImg, onClick, badge }) {
  const found = NAV._found;
  let node;

  if (found && (found.item || found.sample)) {
    node = NAV.cloneButton(found.item || found.sample, { title, icon, iconImg, onClick, tipPlacement: 'right' });
  } else {
    node = U.el('button', {
      class: 'wx-nav-fallback', 'aria-label': title,
      onclick: onClick, html: iconMarkup({ icon, iconImg }, 24)
    });
    UI.attachTip(node, title, 'right');
  }

  node.classList.add('wx-nav-item');
  node.dataset.wxNav = id;
  if (badge != null) NAV.setBadge(node, badge);
  return node;
}

NAV.setBadge = function (node, count) {
  let b = node.querySelector('.wx-nav-badge');
  if (!count) { if (b) b.remove(); return; }
  if (!b) {
    b = U.el('span', { class: 'wx-nav-badge' });
    const anchor = node.querySelector('button,[role="button"]') || node;
    anchor.style.position = anchor.style.position || 'relative';
    anchor.appendChild(b);
  }
  b.textContent = count > 99 ? '99+' : String(count);
};

// --------------------------------------------------------------------------- montagem
NAV.items = [];

const NATIVE_SEPARATOR_CLASS = 'xh8yej3 xjm9jq1 x178xt8z x13fuv20 xx42vgk x18oe1m7 x1sy0etr xstzfhl';

NAV.mountSeparator = function (before) {
  if (!before || !before.parentElement) return null;
  if (NAV._separator && NAV._separator.isConnected) return NAV._separator;
  const separator = U.el('hr', {
    class: NATIVE_SEPARATOR_CLASS + ' wx-nav-separator',
    'data-wx-nav-separator': '1'
  });
  before.parentElement.insertBefore(separator, before);
  NAV._separator = separator;
  return separator;
};

NAV.mount = function () {
  const found = findNav();
  if (!found) return false;
  NAV._found = found;

  NAV.mountHome();

  // Ja montado e ainda no DOM?
  if (NAV._items && NAV._items.length && NAV._items.every((n) => found.list.contains(n))) {
    NAV.mountSeparator(NAV._items[0]);
    return true;
  }

  if (NAV._separator && NAV._separator.isConnected) NAV._separator.remove();
  NAV._separator = null;

  const specs = [
    {
      id: 'wxtra',
      title: 'WhatsApp Xtra (Ctrl+Shift+P)',
      iconImg: BRAND_LOGO,
      icon: ICONS.plus, // usado se o PNG da marca nao carregar
      onClick: (_e, node) => NAV.toggleMenu(node)
    },
    {
      id: 'privacy',
      title: 'Modo privacidade (Ctrl+Alt+B)',
      icon: WXtra.settings().blurMessages ? ICONS.eyeOff : ICONS.eye,
      onClick: async () => {
        const on = !WXtra.settings().blurMessages;
        await WXtra.setSetting({ blurMessages: on, blurChatList: on, blurAvatars: on });
        UI.toast(on ? 'Privacidade ativada' : 'Privacidade desativada');
      }
    },
    {
      id: 'deleted',
      title: 'Mensagens apagadas',
      icon: ICONS.trash,
      onClick: () => { UI.togglePanel(true); UI.openTab('deleted'); }
    }
  ];

  // Ancora: o grupo de baixo (configuracoes/perfil), se existir
  const kids = Array.from(found.list.children);
  const anchor = kids.find((k) => {
    const btn = k.matches('button,[role="button"]') ? k : k.querySelector('button,[role="button"]');
    return btn && WXtra.matchesNative(labelOf(btn), 'navSettingsAnchor');
  });

  // Os itens entram soltos na lista, como irmaos dos icones nativos: assim
  // herdam o espacamento e o alinhamento do proprio WhatsApp.
  NAV._items = specs.map((s) => {
    const node = makeItem(s);
    if (anchor) found.list.insertBefore(node, anchor);
    else found.list.appendChild(node);
    return node;
  });

  NAV.mountSeparator(NAV._items[0]);

  NAV.mountAccounts();
  NAV.refresh();
  if (!NAV._logged) {
    NAV._logged = true;
    console.log(`[WA X] barra nativa integrada (${found.list.children.length} itens, modelo <${(found.item || found.sample).tagName.toLowerCase()}>)`);
  }
  return true;
};

/**
 * Botao "Inicio", acima de Conversas: fecha a conversa aberta e devolve a tela
 * de boas-vindas. Fica fora de `NAV._items` porque o separador da barra e
 * ancorado no primeiro item do Xtra, que continua sendo o da marca.
 */
NAV.mountHome = function () {
  const found = NAV._found;
  if (!found) return null;
  if (NAV._home && found.list.contains(NAV._home)) return NAV._home;

  NAV._home = makeItem({
    id: 'home',
    title: 'Início (dashboard)',
    icon: ICONS.home,
    onClick: () => WXtra.dash.open()
  });
  found.list.insertBefore(NAV._home, found.list.firstChild);
  return NAV._home;
};

/**
 * A troca de contas vive na dashboard (foto do perfil + "+"), nao na barra
 * lateral: dois lugares para a mesma coisa so poluiam a lista de icones.
 */
NAV.mountAccounts = function () {
  if (NAV._accounts) { NAV._accounts.remove(); NAV._accounts = null; }
};

NAV.refresh = function () {
  const priv = (NAV._items || []).find((n) => n.dataset.wxNav === 'privacy');
  if (!priv) return;
  const holder = priv.querySelector('svg');
  if (holder) holder.innerHTML = WXtra.settings().blurMessages ? ICONS.eyeOff : ICONS.eye;
  priv.classList.toggle('wx-on', !!WXtra.settings().blurMessages);
};

// --------------------------------------------------------------------------- menu suspenso
NAV.toggleMenu = function (anchor) {
  if (NAV._menu) { NAV.closeMenu(); return; }

  const s = WXtra.settings();
  const items = [
    { icon: ICONS.bolt, label: 'Painel WA Xtra', hint: 'Ctrl+Shift+P', fn: () => UI.togglePanel(true) },
    { sep: true },
    { icon: ICONS.megaphone, label: 'Envio em massa', hint: 'Ctrl+Shift+B', fn: () => T.openBulk() },
    { icon: ICONS.clock, label: 'Agendar mensagem', hint: 'Ctrl+Shift+S', fn: () => T.openSchedule() },
    { icon: ICONS.plus, label: 'Abrir conversa por numero', hint: 'Ctrl+Shift+O', fn: () => T.openNumber() },
    { sep: true },
    { icon: ICONS.trash, label: 'Mensagens apagadas', fn: () => { UI.togglePanel(true); UI.openTab('deleted'); } },
    {
      icon: ICONS.eyeOff,
      label: WA.peek ? 'Sair da espiada e confirmar leituras' : 'Espiada: ler sem confirmar agora',
      hint: 'Ctrl+Shift+E',
      fn: () => F.togglePeek()
    },
    WA.peek ? {
      icon: ICONS.eye,
      label: 'Sair da espiada SEM confirmar',
      fn: () => F.togglePeek(false, { discard: true })
    } : null,
    {
      icon: ICONS.eyeOff,
      label: 'Modo fantasma: ' + (s.ghostRead ? 'ativado' : 'desativado'),
      fn: async () => {
        const on = !s.ghostRead;
        await WXtra.setSetting({ ghostRead: on });
        UI.toast(on ? 'Modo fantasma ativado: ler sem enviar confirmacao' : 'Modo fantasma desativado');
      }
    },
    { icon: ICONS.bell, label: 'Som deste contato', fn: () => T.openContactSound() },
    { sep: true },
    { icon: ICONS.chart, label: 'Relatorios', fn: () => T.openReports() },
    { icon: ICONS.tag, label: 'Etiquetas', fn: () => T.openLabelManager() },
    { icon: ICONS.download, label: 'Exportar...', fn: () => T.openExportMenu() },
    { sep: true },
    { icon: ICONS.lock, label: 'Bloquear app', hint: 'Ctrl+L', fn: () => F.lock() },
    { icon: ICONS.gear, label: 'Preferencias', hint: 'Ctrl+,', fn: () => WXtra.invoke('win:open-settings') }
  ];

  const menu = U.el('div', { class: 'wx-menu' });
  for (const it of items) {
    if (!it) continue; // itens condicionais (ex: acoes so visiveis na espiada)
    if (it.sep) { menu.appendChild(U.el('div', { class: 'wx-menu-sep' })); continue; }
    menu.appendChild(U.el('button', {
      class: 'wx-menu-item',
      onclick: () => { NAV.closeMenu(); it.fn(); }
    }, [
      U.el('span', { class: 'wx-menu-ico', html: svg(it.icon, 18) }),
      U.el('span', { class: 'wx-menu-label' }, [it.label]),
      it.hint ? U.el('kbd', {}, [it.hint]) : null
    ]));
  }

  // Posiciona fora da tela primeiro para medir sem piscar
  menu.style.left = '-9999px';
  menu.style.top = '0';
  UI.root.appendChild(menu);

  const place = () => {
    const btn = (anchor && anchor.getBoundingClientRect) ? anchor : (NAV._items && NAV._items[0]);
    const r = btn && btn.getBoundingClientRect
      ? btn.getBoundingClientRect()
      : { right: 56, top: 80, left: 0, bottom: 120 };
    const w = menu.offsetWidth || 262;
    const h = menu.offsetHeight || 300;

    let left = r.right + 8;
    if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w - 8);

    let top = r.top;
    if (top + h > window.innerHeight - 8) top = window.innerHeight - h - 8;

    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = Math.max(8, top) + 'px';
  };
  requestAnimationFrame(place);

  NAV._menu = menu;
  NAV._placeMenu = place;
  window.addEventListener('resize', place);
  setTimeout(() => document.addEventListener('mousedown', onOutside, true), 0);
  return menu;
};

function onOutside(e) {
  if (NAV._menu && !NAV._menu.contains(e.target)) NAV.closeMenu();
}

NAV.closeMenu = function () {
  if (!NAV._menu) return;
  NAV._menu.remove();
  NAV._menu = null;
  if (NAV._placeMenu) { window.removeEventListener('resize', NAV._placeMenu); NAV._placeMenu = null; }
  document.removeEventListener('mousedown', onOutside, true);
};

// --------------------------------------------------------------------------- fallback
/**
 * Se o WhatsApp mudar a estrutura da navegacao e o clone falhar, colocamos os
 * botoes no cabecalho da lista de conversas — longe do campo de mensagem, para
 * nunca atrapalhar o botao de audio.
 */
NAV.mountFallback = function () {
  if (NAV._fallback && NAV._fallback.isConnected) return true;

  const header = document.querySelector('#pane-side')
    ? (document.querySelector('#pane-side').parentElement || document.body).querySelector('header')
    : null;
  const host = header || document.querySelector('#side header') || document.querySelector('header');
  if (!host) return false;

  const bar = U.el('div', { class: 'wx-nav-group', style: { flexDirection: 'row', marginLeft: 'auto', gap: '2px' } }, [
    NAV.bindClick(UI.attachTip(U.el('button', {
      class: 'wx-nav-fallback', 'aria-label': 'WhatsApp Xtra (Ctrl+Shift+P)',
      title: 'WhatsApp Xtra (Ctrl+Shift+P)',
      html: iconMarkup({ icon: ICONS.plus, iconImg: BRAND_LOGO }, 22)
    }), 'WhatsApp Xtra (Ctrl+Shift+P)'), (_e, node) => NAV.toggleMenu(node)),
    NAV.bindClick(UI.attachTip(U.el('button', {
      class: 'wx-nav-fallback', 'aria-label': 'Mensagens apagadas',
      title: 'Mensagens apagadas',
      html: svg(ICONS.trash, 20)
    }), 'Mensagens apagadas'), () => { UI.togglePanel(true); UI.openTab('deleted'); })
  ]);

  host.appendChild(bar);
  NAV._fallback = bar;
  console.log('[WA X] barra nativa nao encontrada; usando o cabecalho da lista de conversas');
  return true;
};

// --------------------------------------------------------------------------- resiliencia
/** O WhatsApp re-renderiza a barra; reinserimos quando ela sumir. */
NAV.watch = function () {
  let misses = 0;
  const check = U.throttle(() => {
    try {
      if (NAV._items && NAV._items.length && NAV._items.every((n) => n.isConnected)) { misses = 0; return; }
      NAV._items = null;
      if (NAV.mount()) { misses = 0; return; }
      // Nao achou a barra nativa: usa o plano B para nao ficar sem acesso
      if (++misses >= 3) NAV.mountFallback();
    } catch (_) {}
  }, 1200);
  U.observe(document.body, check);
  setInterval(check, 4000);
  check();
};
