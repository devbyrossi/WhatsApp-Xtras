/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// Boot: registra abas do painel, escuta eventos do processo principal e liga
// todas as features quando o WhatsApp Web termina de carregar.
// ---------------------------------------------------------------------------

// ============================================================ abas do painel
UI.registerTab({
  id: 'quick', label: 'Rapido',
  render() {
    const s = WXtra.settings();
    const box = U.el('div');

    box.appendChild(U.el('div', { class: 'wx-row wrap', style: { marginBottom: '12px' } }, [
      UI.button('Envio em massa', () => T.openBulk(), 'sm'),
      UI.button('Agendar', () => T.openSchedule(), 'sm ghost'),
      UI.button('Abrir numero', () => T.openNumber(), 'sm ghost'),
      UI.button('Atalhos', () => T.openShortcutsHelp(), 'sm ghost'),
      UI.button('Tutorial guiado', () => F.replayOnboarding(), 'sm ghost')
    ]));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(U.el('label', { style: { fontSize: '12px', color: 'var(--wx-fg2)' } }, ['Privacidade']));
    const flag = (key, label, desc) => UI.toggle(label, desc, !!s[key], async (v) => {
      await WXtra.setSetting({ [key]: v });
    });
    box.appendChild(flag('blurMessages', 'Borrar mensagens', 'Passe o mouse para revelar'));
    box.appendChild(flag('blurChatList', 'Borrar lista de conversas'));
    box.appendChild(flag('blurAvatars', 'Borrar fotos de perfil'));
    box.appendChild(flag('hideChatNames', 'Ocultar nomes'));
    box.appendChild(flag('blurWhenUnfocused', 'Borrar tudo quando a janela perder o foco'));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(U.el('label', { style: { fontSize: '12px', color: 'var(--wx-fg2)' } }, ['Notificacoes']));
    box.appendChild(flag('muteAll', 'Silenciar tudo'));
    box.appendChild(flag('notificationSound', 'Som de notificacao'));
    box.appendChild(flag('hidePreviewInNotifications', 'Ocultar previa do texto'));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(U.el('div', { class: 'wx-row wrap' }, [
      UI.button('Exportar contatos', () => T.exportContacts(), 'sm ghost'),
      UI.button('Exportar grupo', () => T.exportGroupMembers(), 'sm ghost'),
      UI.button('Exportar conversa', () => T.exportChat(), 'sm ghost')
    ]));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(UI.button('Abrir preferencias completas', () => WXtra.invoke('win:open-settings'), 'ghost'));

    if (!WA.hasWPP()) {
      box.appendChild(U.el('div', {
        class: 'wx-card',
        style: { marginTop: '12px', borderColor: 'var(--wx-warn)' }
      }, [
        U.el('h4', {}, ['Modo limitado']),
        U.el('p', {}, ['O modulo wa-js nao foi encontrado. Envio em massa e exportacoes ficam indisponiveis. Rode "npm install" para habilitar.'])
      ]));
    }
    return box;
  }
});

UI.registerTab({
  id: 'qr', label: 'Respostas',
  render() {
    const box = U.el('div');
    const list = WXtra.state.quickReplies || [];

    box.appendChild(U.el('p', { class: 'wx-muted', style: { marginTop: 0 } }, [
      `Digite ${WXtra.settings().quickReplyTrigger || '/'} + atalho na caixa de mensagem.`
    ]));

    const form = (item) => {
      const sc = UI.input({ value: item ? item.shortcut : '', placeholder: 'atalho' });
      const ti = UI.input({ value: item ? item.title : '', placeholder: 'titulo' });
      const tx = UI.textarea({ placeholder: 'Texto da resposta. Use {{primeironome}}, {{saudacao}}...' });
      tx.value = item ? item.text : '';
      UI.modal({
        title: item ? 'Editar resposta' : 'Nova resposta rapida',
        body: U.el('div', {}, [UI.field('Atalho', sc), UI.field('Titulo', ti), UI.field('Texto', tx)]),
        actions: [
          { label: 'Cancelar', kind: 'ghost' },
          {
            label: 'Salvar',
            onClick: async ({ close }) => {
              if (!sc.value.trim() || !tx.value.trim()) return UI.toast('Preencha atalho e texto', 'err');
              const r = await WXtra.invoke('qr:save', {
                id: item ? item.id : undefined,
                shortcut: sc.value.trim().replace(/\s+/g, ''),
                title: ti.value.trim(), text: tx.value
              });
              if (r && r.ok) { WXtra.state.quickReplies = r.data; UI.refreshTab(); close(); UI.toast('Salvo'); }
            }
          }
        ]
      });
    };

    box.appendChild(UI.button('+ Nova resposta', () => form(null), 'sm'));
    box.appendChild(U.el('div', { class: 'wx-sep' }));

    if (!list.length) box.appendChild(U.el('div', { class: 'wx-empty' }, ['Nenhuma resposta rapida.']));
    for (const q of list) {
      box.appendChild(U.el('div', { class: 'wx-card' }, [
        U.el('div', { class: 'wx-row', style: { justifyContent: 'space-between' } }, [
          U.el('h4', {}, [(WXtra.settings().quickReplyTrigger || '/') + q.shortcut + '  ' + (q.title || '')]),
          U.el('div', { class: 'wx-row' }, [
            UI.button('✎', () => form(q), 'sm ghost'),
            UI.button('🗑', async () => {
              const r = await WXtra.invoke('qr:remove', q.id);
              if (r && r.ok) { WXtra.state.quickReplies = r.data; UI.refreshTab(); }
            }, 'sm ghost')
          ])
        ]),
        U.el('p', {}, [q.text])
      ]));
    }
    return box;
  }
});

UI.registerTab({
  id: 'sched', label: 'Agendados',
  render() {
    const box = U.el('div');
    box.appendChild(UI.button('+ Novo agendamento', () => T.openSchedule(), 'sm'));
    box.appendChild(U.el('div', { class: 'wx-sep' }));
    const holder = U.el('div', {}, [U.el('div', { class: 'wx-empty' }, ['Carregando...'])]);
    box.appendChild(holder);

    WXtra.invoke('sched:list').then((r) => {
      const jobs = (r && r.ok ? r.data : []).slice().sort((a, b) => a.runAt - b.runAt);
      holder.innerHTML = '';
      if (!jobs.length) { holder.appendChild(U.el('div', { class: 'wx-empty' }, ['Nenhuma mensagem agendada.'])); return; }
      const statusMap = { pending: '⏳ pendente', sending: '📤 enviando', done: '✅ enviado', failed: '❌ falhou' };
      for (const j of jobs) {
        holder.appendChild(U.el('div', { class: 'wx-card' }, [
          U.el('div', { class: 'wx-row', style: { justifyContent: 'space-between' } }, [
            U.el('h4', {}, [j.chatName || j.chatId]),
            UI.button('🗑', async () => {
              await WXtra.invoke('sched:remove', j.id);
              UI.refreshTab();
            }, 'sm ghost')
          ]),
          U.el('p', {}, [j.text]),
          U.el('div', { style: { marginTop: '6px' } }, [
            U.el('span', { class: 'wx-chip' }, [U.fmtDate(j.runAt)]),
            U.el('span', { class: 'wx-chip' }, [statusMap[j.status] || j.status]),
            j.repeat && j.repeat !== 'none' ? U.el('span', { class: 'wx-chip' }, ['🔁 ' + j.repeat]) : null,
            j.lastError ? U.el('span', { class: 'wx-chip', style: { color: 'var(--wx-danger)' } }, [j.lastError]) : null
          ])
        ]));
      }
    });
    return box;
  }
});

UI.registerTab({
  id: 'bulk', label: 'Massa',
  render() {
    const st = WXtra.state.bulk;
    const box = U.el('div');

    if (!st.total) {
      box.appendChild(U.el('div', { class: 'wx-empty' }, ['Nenhum envio executado nesta sessao.']));
      box.appendChild(UI.button('Iniciar envio em massa', () => T.openBulk()));
      return box;
    }

    const pct = st.total ? Math.round(((st.sent + st.failed) / st.total) * 100) : 0;
    box.appendChild(U.el('div', { class: 'wx-row', style: { justifyContent: 'space-between' } }, [
      U.el('b', {}, [`${st.sent + st.failed}/${st.total}`]),
      U.el('span', { class: 'wx-muted' }, [`${st.sent} ok · ${st.failed} falhas`])
    ]));
    box.appendChild(U.el('div', { class: 'wx-progress' }, [U.el('i', { style: { width: pct + '%' } })]));

    if (st.running) {
      box.appendChild(U.el('div', { class: 'wx-row' }, [
        UI.button(st.paused ? '▶ Retomar' : '⏸ Pausar', () => { st.paused = !st.paused; UI.refreshTab(); }, 'sm ghost'),
        UI.button('⏹ Cancelar', async () => {
          if (await UI.confirm('Cancelar envio', 'Interromper o envio em andamento?')) { st.cancel = true; UI.refreshTab(); }
        }, 'sm danger')
      ]));
    } else {
      box.appendChild(UI.button('Novo envio', () => T.openBulk(), 'sm'));
    }

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    for (const l of (st.log || []).slice(0, 60)) {
      box.appendChild(U.el('div', { class: 'wx-row', style: { padding: '5px 0', borderBottom: '1px solid var(--wx-border)', fontSize: '12.5px' } }, [
        U.el('span', {}, [l.ok ? '✅' : '❌']),
        U.el('span', { style: { flex: '1' } }, [`${l.name || ''} ${l.phone}`]),
        l.error ? U.el('small', { class: 'wx-muted' }, [l.error]) : null
      ]));
    }
    return box;
  }
});

UI.registerTab({
  id: 'deleted', label: 'Apagadas',
  render() {
    const box = U.el('div');
    const holder = U.el('div', {}, [U.el('div', { class: 'wx-empty' }, ['Carregando...'])]);

    const search = UI.input({ placeholder: 'Buscar no historico...' });
    const onlyChat = U.el('input', { type: 'checkbox' });
    onlyChat.checked = !!T._deletedFilter;

    const load = async () => {
      const r = await WXtra.invoke('db:list-deleted', {
        query: search.value.trim() || undefined,
        chatId: onlyChat.checked ? T._deletedFilter : undefined,
        limit: 120
      });
      holder.innerHTML = '';
      const data = r && r.ok ? r.data : { items: [], total: 0 };
      if (!data.items.length) {
        holder.appendChild(U.el('div', { class: 'wx-empty' }, [
          'Nenhuma mensagem apagada registrada ainda.\nO WX arquiva localmente o que sincroniza e mantem ate voce limpar o historico.'
        ]));
        return;
      }
      holder.appendChild(U.el('div', { class: 'wx-muted', style: { marginBottom: '6px' } }, [`${data.total} registro(s)`]));

      for (const m of data.items) {
        const thumb = U.el('div', {
          class: 'wx-del-thumb',
          onclick: () => m.hasMedia ? T.viewDeletedMedia(m.id) : WA.openChatAtMessage(m.chatId, m.id)
        }, [iconFor(m)]);

        if (m.hasMedia && /^image\//.test(m.mimetype || '')) {
          WXtra.invoke('db:get-media', { msgId: m.id }).then((res) => {
            if (res && res.ok && res.data) {
              thumb.innerHTML = '';
              thumb.appendChild(U.el('img', { src: res.data.dataUrl }));
            }
          });
        }

        holder.appendChild(U.el('div', { class: 'wx-del' }, [
          thumb,
          U.el('div', { class: 'wx-del-main' }, [
            U.el('h5', {}, [m.chatName || String(m.chatId).split('@')[0] || 'Conversa']),
            U.el('p', {}, [m.body || (m.hasMedia ? '(midia recuperada)' : '(conteudo nao capturado)')]),
            U.el('div', { class: 'wx-del-meta' }, [
              U.el('span', {}, ['🗑 ' + U.fmtDate(m.deletedAt)]),
              m.authorName ? U.el('span', {}, ['de ' + m.authorName]) : null,
              m.recovered ? null : U.el('span', { style: { color: 'var(--wx-warn)' } }, ['nao estava no cache']),
              U.el('a', {
                href: '#', style: { color: 'var(--wx-accent)' },
                // Vai ate a mensagem, nao so ate a conversa
                onclick: (e) => { e.preventDefault(); WA.openChatAtMessage(m.chatId, m.id); }
              }, ['abrir conversa'])
            ])
          ])
        ]));
      }
    };

    search.addEventListener('input', U.debounce(load, 320));
    onlyChat.addEventListener('change', load);

    box.appendChild(search);
    box.appendChild(U.el('label', { class: 'wx-row', style: { fontSize: '12px', margin: '8px 0' } }, [
      onlyChat, U.el('span', { class: 'wx-muted' }, ['Somente a conversa aberta'])
    ]));
    box.appendChild(U.el('div', { class: 'wx-row wrap', style: { marginBottom: '8px' } }, [
      UI.button('Exportar CSV', () => T.exportDeleted(), 'sm ghost'),
      UI.button('Limpar historico', async () => {
        if (!await UI.confirm('Limpar historico', 'Apagar todas as mensagens guardadas e midias deste dispositivo?')) return;
        await WXtra.invoke('db:clear', {});
        UI.refreshTab();
      }, 'sm ghost'),
      UI.button('Uso de disco', async () => {
        const r = await WXtra.invoke('db:stats', {});
        if (r && r.ok) {
          const mb = (r.data.bytes / 1048576).toFixed(1);
          UI.toast(WXtra.t('dynamic.deletedStats', { deleted: r.data.deleted, media: r.data.mediaCount, size: mb }), null, 6000);
        }
      }, 'sm ghost')
    ]));
    box.appendChild(holder);
    load();
    return box;
  }
});

function iconFor(m) {
  if (m.hasMedia) return ({ image: '🖼', video: '🎥', audio: '🎵', ptt: '🎤', sticker: '🏷', document: '📄' })[m.type] || '📎';
  return ({ image: '🖼', video: '🎥', audio: '🎵', ptt: '🎤', sticker: '🏷', document: '📄' })[m.type] || '💬';
}

UI.registerTab({
  id: 'tools', label: 'Mais',
  render() {
    const box = U.el('div');
    const s = WXtra.settings();

    box.appendChild(U.el('label', { style: { fontSize: '12px', color: 'var(--wx-fg2)' } }, ['Aparencia']));
    box.appendChild(UI.field('Tema', UI.select([
      { value: 'system', label: 'Sistema' }, { value: 'dark', label: 'Escuro' },
      { value: 'light', label: 'Claro' }, { value: 'oled', label: 'OLED (preto puro)' }
    ], s.theme, { onchange: (e) => WXtra.setSetting({ theme: e.target.value }) })));

    const color = UI.input({ type: 'color', value: s.accentColor || '#25D366' });
    color.addEventListener('change', () => WXtra.setSetting({ accentColor: color.value }));
    box.appendChild(UI.field('Cor de destaque', color));

    box.appendChild(UI.toggle('Modo compacto', 'Mais conversas na tela', !!s.compactMode, (v) => WXtra.setSetting({ compactMode: v })));
    box.appendChild(UI.toggle('Baloes arredondados', null, !!s.roundedBubbles, (v) => WXtra.setSetting({ roundedBubbles: v })));
    box.appendChild(UI.toggle('Ocultar banners/anuncios', null, s.hideAdsAndBanners !== false, (v) => WXtra.setSetting({ hideAdsAndBanners: v })));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(U.el('div', { class: 'wx-row' }, [
      UI.button('Zoom -', () => WXtra.invoke('win:zoom', -0.1), 'sm ghost'),
      UI.button('Zoom 100%', () => WXtra.invoke('win:zoom', 0), 'sm ghost'),
      UI.button('Zoom +', () => WXtra.invoke('win:zoom', 0.1), 'sm ghost')
    ]));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(U.el('label', { style: { fontSize: '12px', color: 'var(--wx-fg2)' } }, ['Seguranca']));
    box.appendChild(UI.toggle('Bloqueio automatico por PIN', 'Configure o PIN nas preferencias', !!s.lockEnabled, (v) => WXtra.setSetting({ lockEnabled: v })));
    box.appendChild(UI.button('🔒 Bloquear agora', () => F.lock(), 'ghost'));

    box.appendChild(U.el('div', { class: 'wx-sep' }));
    box.appendChild(UI.toggle('Registrar mensagens apagadas', 'Anti-revoke', !!s.antiRevoke, (v) => WXtra.setSetting({ antiRevoke: v })));
    box.appendChild(UI.toggle('Espiada (so agora)', 'Le sem confirmar; ao desligar, as conversas espiadas sao marcadas como lidas. Ctrl+Shift+E', !!WA.peek, (v) => F.togglePeek(v)));
    box.appendChild(UI.toggle('Modo fantasma', 'Ve mensagens sem enviar o duplo check azul. Altera a conta e sincroniza com o celular', !!s.ghostRead, (v) => WXtra.setSetting({ ghostRead: v })));
    box.appendChild(UI.button('Restaurar confirmacoes de leitura', async () => {
      const done = await WA.forceReadReceipts(true);
      UI.toast(done
        ? 'Confirmacoes de leitura reativadas na conta'
        : 'Nao foi possivel restaurar (wa-js indisponivel)', done ? null : 'err');
      if (done) UI.refreshTab();
    }, 'ghost sm'));
    box.appendChild(U.el('p', { class: 'wx-muted' }, [
      'Use se voce desligou o modo fantasma mas continua sem ver quem leu suas mensagens.'
    ]));
    box.appendChild(U.el('p', { class: 'wx-muted' }, ['Modulo wa-js: ' + (WA.hasWPP() ? 'ativo ✅' : 'indisponivel ⚠')]));
    return box;
  }
});

// ============================================================ eventos do main
WXtra.on('wa:settings', (payload) => {
  if (!payload) return;
  if (payload.settings) WXtra.state.settings = payload.settings;
  if (payload.quickReplies) WXtra.state.quickReplies = payload.quickReplies;
  if (payload.labels) WXtra.state.labels = payload.labels;
  if (payload.chatLabels) WXtra.state.chatLabels = payload.chatLabels;
  if (payload.notes) WXtra.state.notes = payload.notes;
  WXtra.state.pendingAccount = payload.pendingAccount || null;
  if (WXtra.dash) WXtra.dash.renderPending();
  F.applyAppearance();
  F.applyPrivacy();
  F.resetIdle();
  NAV.refresh();
  if (UI.panel && UI.panel.classList.contains('wx-open')) UI.refreshTab();
});

WXtra.on('wa:accounts', (accounts) => {
  WXtra.state.accounts = accounts || [];
  NAV.mountAccounts(); // limpa o alternador antigo da barra, se ainda existir
  if (WXtra.dash) WXtra.dash.refresh();
});

WXtra.on('wa:deleted-added', () => {
  if (UI.activeTab === 'deleted' && UI.panel.classList.contains('wx-open')) UI.refreshTab();
});

// Conversa aberta e visivel: o card de notificacao dela perde o sentido
let lastSeenChat = null;
function reportSeen() {
  if (!WXtra.state.windowFocused) return;
  const id = WA.getActiveChatIdDom();
  if (!id || id === lastSeenChat) return;
  lastSeenChat = id;
  WXtra.send('wa:chat-seen', id);
}
U.every(reportSeen, 800);

WXtra.on('wa:window-focus', (focused) => {
  WXtra.state.windowFocused = !!focused;
  lastSeenChat = null;
  if (focused) setTimeout(reportSeen, 150);
  F.applyPrivacy();
});

WXtra.on('wa:open-chat', (chatId) => { if (chatId) WA.openChat(chatId); });

WXtra.on('wa:run-job', (job) => T.runJob(job));

WXtra.on('wa:quick-send', (payload) => T.quickSend(payload));

WXtra.on('wa:quick-mute', async ({ reqId, chatId, seconds }) => {
  let ok = false;
  let error = '';
  try { await WA.mute(chatId, seconds); ok = true; }
  catch (err) { error = (err && err.message) || 'falha ao silenciar'; }
  WXtra.send('quick:mute-result', { reqId, ok, error });
});

// Exposto porque a dashboard da tela inicial dispara os mesmos comandos do
// menu nativo e dos atalhos de teclado.
WXtra.runCmd = function (cmd) {
  switch (cmd) {
    case 'toggle-panel': UI.togglePanel(); break;
    case 'bulk': T.openBulk(); break;
    case 'schedule': T.openSchedule(); break;
    case 'quick-replies': UI.togglePanel(true); UI.openTab('qr'); break;
    case 'open-number': T.openNumber(); break;
    case 'export-contacts': T.exportContacts(); break;
    case 'export-group': T.exportGroupMembers(); break;
    case 'export-chat': T.exportChat(); break;
    case 'peek': F.togglePeek(); break;
    case 'lock': F.lock(); break;
    case 'shortcuts-help': T.openShortcutsHelp(); break;
    case 'deleted-log': UI.togglePanel(true); UI.openTab('deleted'); break;
    case 'contact-sound': T.openContactSound(); break;
    case 'labels': T.openLabelManager(); break;
    case 'reports': T.openReports(); break;
    case 'search-chat': {
      const btn = document.querySelector('#main [data-testid="conversation-search"]')
        || Array.from(document.querySelectorAll('#main [aria-label]'))
          .find((node) => WXtra.matchesNative(node.getAttribute('aria-label'), 'search'));
      if (btn) (btn.closest('button') || btn).click();
      break;
    }
    default: break;
  }
};

WXtra.on('wa:cmd', (cmd) => WXtra.runCmd(cmd));

// ============================================================ inicializacao
(async function bootstrap() {
  const st = await WXtra.invoke('app:get-state');
  if (st && st.ok) {
    WXtra.state.settings = st.data.settings || {};
    WXtra.state.quickReplies = st.data.quickReplies || [];
    WXtra.state.labels = st.data.labels || [];
    WXtra.state.chatLabels = st.data.chatLabels || {};
    WXtra.state.notes = st.data.notes || {};
    WXtra.state.accounts = st.data.accounts || [];
    WXtra.state.pendingAccount = st.data.pendingAccount || null;
    WXtra.state.accountId = (window.wxtraBridge && window.wxtraBridge.accountId) || st.data.activeAccount;
  }

  F.initNotifications(); // suprime as notificacoes nativas o quanto antes

  await U.waitFor(() => document.body, 30000, 100);
  UI.mount();
  UI.initTooltips();
  // A tela de QR do WhatsApp nao tem volta: o aviso de conta pendente e a saida
  try { WXtra.dash.renderPending(); } catch (err) { console.warn('[WA X] conta pendente:', err.message); }
  F.applyAppearance();
  F.applyPrivacy();
  F.initShortcuts();
  F.initQuickReplies();
  F.initIdleWatch();
  // Antes do WA.ready de proposito: a tela de carregamento do WhatsApp aparece
  // justamente durante essa espera, entao marca-la depois seria tarde demais.
  F.initSplashWatch();
  // O cartao da tela inicial tambem pode aparecer antes de o wa-js declarar
  // que esta pronto. Iniciar este observador agora evita exibir por segundos
  // o convite nativo de baixar o WhatsApp antes de trocar pela marca Xtra.
  F.initBannerWatch();
  F.initDrawerBrandWatch();

  const ready = await WA.ready(180000);
  if (!ready) {
    console.warn('[WA X] WhatsApp nao ficou pronto a tempo');
    WXtra.send('wa:ready', false);
    return;
  }

  // Cada modulo e independente: o wa-js falha em partes dependendo da versao
  // do WhatsApp Web, e uma falha isolada nao pode derrubar os demais.
  const safe = (label, fn) => {
    try { fn(); } catch (err) { console.warn(`[WA X] ${label} falhou: ${err.message}`); }
  };

  safe('navegacao', () => NAV.watch());
  // Aguarda a barra nativa montar para destacar controles reais no tutorial.
  F.maybeStartOnboarding();
  safe('espiada', () => WA.initPeekGuard());
  safe('privacidade', () => F.initPrivacyWatch());
  safe('apagadas', () => F.initRevokeScanner());
  safe('contador', () => F.initBadge());
  // Antes do patch de play(): sem o relogio de gestos tudo pareceria bipe deles
  safe('relogio de gestos', () => F.initGestureClock());
  safe('volume nos audios', () => F.initAudioVolumeControls());
  safe('barra de etiquetas', () => T.initLabelBar());
  safe('botoes da conversa', () => F.initChatExtras());
  safe('botao da lista', () => F.initListHeader());
  // Ja iniciado antes de WA.ready para evitar o flash do cartao nativo.
  safe('gravador', () => F.initRecorder());
  setTimeout(() => safe('backfill', () => F.backfill()), 6000);

  // Confirma que o canal do banco esta respondendo e mostra o tamanho do historico
  WXtra.invoke('db:stats', {}).then((r) => {
    if (r && r.ok) {
      const d = r.data;
      console.log(`[WA X] historico: ${d.cached} em cache, ${d.deleted} apagadas, ${(d.bytes / 1048576).toFixed(1)} MB`);
    } else {
      console.warn('[WA X] historico indisponivel:', r && r.error);
    }
  });
  safe('anti-revoke', () => F.initAntiRevoke());
  safe('notificacoes', () => F.initWppNotifications());
  safe('auto resposta', () => F.initAutoReply());

  // Avisa o agendador que esta conta ja pode receber jobs
  const announce = () => WXtra.send('wa:ready', WA.isLoggedIn());
  announce();
  setInterval(announce, 30000);

  // Foto e numero da propria conta: e o que identifica de onde veio cada aviso
  // quando varias contas estao conectadas ao mesmo tempo.
  const announceProfile = async () => {
    try {
      const me = WA.getMe();
      if (!me) return;
      WXtra.send('wa:profile', {
        avatar: await WA.getProfilePic(me),
        phone: String(me).split('@')[0]
      });
    } catch (_) {}
  };
  announceProfile();
  setInterval(announceProfile, 300000);

  const evts = (WA._events || []).join(',') || 'nenhum';
  console.log(`[WA X] v${WXtra.version} pronto — ${WA.hasWPP() ? 'wa-js ativo' : 'modo DOM'}`
    + ` — navegacao: ${(NAV._items && NAV._items.length) ? 'nativa' : (NAV._fallback ? 'fallback' : 'pendente')}`
    + ` — eventos: ${evts}`);
})();
