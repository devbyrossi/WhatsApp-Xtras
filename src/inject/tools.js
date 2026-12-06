/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
/* eslint-disable */
// ---------------------------------------------------------------------------
// Ferramentas: envio em massa, agendamento, exportacao, etiquetas, notas.
// ---------------------------------------------------------------------------
const T = WXtra.tools = {};

// =========================================================== abrir por numero
T.openNumber = function () {
  const input = UI.input({ placeholder: '5511999998888', autofocus: 'true' });
  const msg = UI.textarea({ placeholder: 'Mensagem inicial (opcional)' });
  return UI.modal({
    title: 'Abrir conversa por numero',
    body: U.el('div', {}, [
      UI.field('Numero (com DDI/DDD)', input),
      UI.field('Mensagem', msg),
      U.el('p', { class: 'wx-muted' }, ['Funciona mesmo com numeros que nao estao na agenda.'])
    ]),
    actions: [
      { label: 'Cancelar', kind: 'ghost' },
      {
        label: 'Abrir',
        onClick: async ({ close }) => {
          const phone = U.normPhone(input.value);
          if (!phone) return UI.toast('Numero invalido', 'err');
          close();
          const chk = await WA.checkNumber(phone);
          if (chk.exists === false) return UI.toast('Numero sem WhatsApp', 'err');
          await WA.openChat(phone);
          if (msg.value.trim()) {
            await U.sleep(1500);
            await WA.sendText(phone, msg.value.trim()).catch((e) => UI.toast(e.message, 'err'));
          }
        }
      }
    ]
  });
};

// =========================================================== agendamento
/**
 * Campo de destino com busca nas proprias conversas: contatos e grupos que ja
 * existem no ChatStore, filtrados por nome ou numero. Digitar um numero solto
 * continua valendo — quem nao esta na lista ainda pode ser agendado.
 */
T.chatPicker = function (chat) {
  const input = UI.input({
    placeholder: WXtra.ts('Nome, número ou id@c.us'),
    value: chat ? (chat.name || chat.id) : '',
    autocomplete: 'off'
  });
  let picked = chat ? { id: chat.id, name: chat.name || chat.id } : null;

  const list = U.el('div', { class: 'wx-picker-list' });
  const wrap = U.el('div', { class: 'wx-picker' }, [input, list]);

  // A foto vem do cache local de miniaturas do proprio WhatsApp (a mesma URL
  // que a lista de conversas usa). Sem download extra e sem esbarrar na CSP,
  // que bloqueia `data:` em imagens.
  const thumbFor = (wid) => {
    try {
      const store = WA.store('ProfilePicThumbStore');
      const model = store && store.get ? store.get(wid) : null;
      return (model && (model.img || model.imgFull)) || '';
    } catch (_) { return ''; }
  };

  const chats = () => {
    const store = WA.store('ChatStore');
    const models = store && store.getModelsArray ? store.getModelsArray() : [];
    return models
      .map((c) => {
        const id = c.id && c.id.toString ? String(c.id.toString()) : String(c.id || '');
        return {
          id,
          name: c.formattedTitle || c.name || id.split('@')[0],
          group: !!c.isGroup || /@g\.us$/.test(id),
          thumb: thumbFor(c.id),
          t: Number(c.t) || 0
        };
      })
      .filter((c) => c.id && !c.id.includes('status@broadcast'));
  };

  const close = () => list.classList.remove('open');
  const render = (term) => {
    const q = String(term || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const items = chats()
      .filter((c) => !q
        || c.name.toLowerCase().includes(q)
        || (digits.length >= 3 && c.id.replace(/\D/g, '').includes(digits)))
      .sort((a, b) => b.t - a.t)
      .slice(0, 8);

    list.innerHTML = '';
    if (!items.length) return close();
    for (const item of items) {
      list.appendChild(U.el('button', {
        class: 'wx-picker-item', type: 'button',
        onclick: () => {
          picked = item;
          input.value = item.name;
          close();
        }
      }, [
        U.el('span', { class: 'wx-picker-av' }, [
          item.thumb
            ? U.el('img', { src: item.thumb, alt: '', loading: 'lazy' })
            : String(item.name || '?').trim().slice(0, 1).toUpperCase()
        ]),
        U.el('b', {}, [item.name]),
        U.el('span', { class: 'wx-picker-kind' }, [item.group ? WXtra.ts('grupo') : WXtra.ts('contato')])
      ]));
    }
    list.classList.add('open');
  };

  input.addEventListener('focus', () => render(input.value));
  input.addEventListener('input', () => { picked = null; render(input.value); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) close(); }, true);

  return {
    el: wrap,
    // Preferimos o item escolhido; sem escolha, vale o que foi digitado
    chatId: () => (picked ? picked.id : WA.toChatId(input.value.trim())),
    name: () => (picked ? picked.name : input.value.trim().split('@')[0]),
    filled: () => !!(picked || input.value.trim())
  };
};

/** Chips que inserem as variaveis no ponto onde o cursor esta. */
T.varChips = function (field, keys) {
  const insert = (snippet) => {
    const start = field.selectionStart == null ? field.value.length : field.selectionStart;
    const end = field.selectionEnd == null ? start : field.selectionEnd;
    field.value = field.value.slice(0, start) + snippet + field.value.slice(end);
    const pos = start + snippet.length;
    field.focus();
    field.setSelectionRange(pos, pos);
  };
  return U.el('div', { class: 'wx-chips' }, (keys || ['nome', 'primeironome', 'saudacao', 'data', 'hora'])
    .map((key) => U.el('button', {
      class: 'wx-chip-btn', type: 'button',
      title: WXtra.ts('Inserir na mensagem'),
      onclick: () => insert('{{' + key + '}}')
    }, ['{{' + key + '}}'])));
};

T.openSchedule = async function () {
  const chat = await WA.getActiveChat();
  const now = new Date(Date.now() + 10 * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  const dateVal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timeVal = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  const picker = T.chatPicker(chat);
  const text = UI.textarea({ placeholder: WXtra.ts('Escreva a mensagem…') });
  const date = UI.input({ type: 'date', value: dateVal });
  const time = UI.input({ type: 'time', value: timeVal });
  const repeat = UI.select([
    { value: 'none', label: 'Nao repetir' },
    { value: 'daily', label: 'Todo dia' },
    { value: 'weekdays', label: 'Dias uteis' },
    { value: 'weekly', label: 'Toda semana' },
    { value: 'monthly', label: 'Todo mes' }
  ], 'none');

  let media = null;
  const mediaLabel = U.el('span', { class: 'wx-muted' }, ['Nenhum anexo']);
  const mediaRow = U.el('div', { class: 'wx-row' }, [
    UI.button('Anexar imagem', async () => {
      const r = await WXtra.invoke('file:pick-image');
      if (r && r.ok && r.data) {
        media = { dataUrl: r.data.dataUrl, filename: r.data.path.split(/[\\/]/).pop() };
        mediaLabel.textContent = media.filename;
      }
    }, 'sm ghost'),
    UI.button('Remover', () => { media = null; mediaLabel.textContent = WXtra.ts('Nenhum anexo'); }, 'sm ghost'),
    mediaLabel
  ]);

  const sendLate = U.el('input', { type: 'checkbox' });
  sendLate.checked = true;

  return UI.modal({
    title: 'Agendar mensagem',
    body: U.el('div', {}, [
      UI.field('Destino', picker.el),
      UI.field('Mensagem', U.el('div', {}, [text, T.varChips(text)])),
      UI.field('Anexo', mediaRow),
      U.el('div', { class: 'wx-row' }, [
        U.el('div', { style: { flex: '1' } }, [UI.field('Data', date)]),
        U.el('div', { style: { flex: '1' } }, [UI.field('Hora', time)])
      ]),
      UI.field('Repetir', repeat),
      U.el('label', { class: 'wx-row', style: { fontSize: '12.5px' } }, [
        sendLate,
        U.el('span', {}, ['Enviar assim que o app abrir, se o horario ja tiver passado'])
      ]),
      U.el('p', { class: 'wx-muted' }, ['O app precisa estar aberto e conectado no horario do envio.'])
    ]),
    actions: [
      { label: 'Ver agendados', kind: 'ghost', onClick: ({ close }) => { close(); UI.togglePanel(true); UI.openTab('sched'); } },
      {
        label: 'Agendar',
        onClick: async ({ close }) => {
          const runAt = new Date(`${date.value}T${time.value}`).getTime();
          if (!picker.filled()) return UI.toast('Informe o destino', 'err');
          if (!text.value.trim() && !media) return UI.toast('Escreva a mensagem ou anexe um arquivo', 'err');
          if (!runAt || runAt < Date.now()) return UI.toast('Escolha uma data futura', 'err');

          const chatId = picker.chatId();
          if (!WA.isGroup(chatId)) {
            const chk = await WA.checkNumber(chatId);
            if (chk.exists === false) return UI.toast('Esse numero nao tem WhatsApp', 'err');
          }

          const r = await WXtra.invoke('sched:add', {
            chatId,
            chatName: picker.name() || chatId.split('@')[0],
            text: text.value, runAt, repeat: repeat.value,
            media, sendLate: sendLate.checked
          });
          if (r && r.ok) { UI.toast(WXtra.t('dynamic.scheduledFor', { date: U.fmtDate(runAt) })); close(); }
          else UI.toast('Falha ao agendar', 'err');
        }
      }
    ]
  });
};

/**
 * Executa um job vindo do processo principal.
 * Confirma a existencia do destino antes de enviar e so responde "ok" depois
 * que o WhatsApp aceitou a mensagem, para o agendador nao marcar como enviada
 * uma mensagem que ficou presa.
 */
T._runningJobs = new Set();

T.runJob = async function (job) {
  if (!job || !job.dispatchId) return;
  if (T._runningJobs.has(job.dispatchId)) return;
  T._runningJobs.add(job.dispatchId);

  const done = (ok, error) => {
    T._runningJobs.delete(job.dispatchId);
    WXtra.send('wa:job-result', { dispatchId: job.dispatchId, ok, error });
  };

  try {
    const ready = await WA.ready(25000);
    if (!ready || !WA.isLoggedIn()) throw new Error('WhatsApp ainda nao conectado');

    const chatId = WA.toChatId(job.chatId);

    // Numero inexistente falha rapido em vez de tentar 4 vezes
    if (!WA.isGroup(chatId) && WA.hasWPP()) {
      const chk = await WA.checkNumber(chatId);
      if (chk.exists === false) throw new Error('numero sem WhatsApp');
    }

    const text = U.template(job.text, null, { name: job.chatName, phone: String(chatId).split('@')[0] });

    let res;
    if (job.media && job.media.dataUrl) {
      res = await WA.sendFile(chatId, job.media.dataUrl, {
        caption: text,
        filename: job.media.filename || undefined,
        waitForAck: true
      });
    } else {
      if (!text.trim()) throw new Error('mensagem vazia');
      res = await WA.sendText(chatId, text, { waitForAck: true });
    }

    if (!res || res.ok === false) throw new Error('o WhatsApp nao confirmou o envio');
    done(true);
    UI.toast(WXtra.t('dynamic.scheduleSentTo', { name: job.chatName }), null, 4000);
  } catch (err) {
    done(false, err.message || String(err));
    UI.toast(WXtra.t('dynamic.scheduleFailed', { error: err.message || err }), 'err', 6000);
  }
};

// =========================================================== envio em massa
T.openBulk = function () {
  const list = UI.textarea({ placeholder: '5511999998888,Joao\n5511888887777,Maria\n\nOu cole so os numeros, um por linha.' });
  list.style.minHeight = '120px';
  const text = UI.textarea({ placeholder: '{{saudacao}} {{primeironome}}! ...' });
  const minD = UI.input({ type: 'number', value: WXtra.settings().bulkMinDelayMs, min: '1000', step: '500' });
  const maxD = UI.input({ type: 'number', value: WXtra.settings().bulkMaxDelayMs, min: '1500', step: '500' });
  const pauseEvery = UI.input({ type: 'number', value: WXtra.settings().bulkPauseEvery, min: '0' });
  const pauseSecs = UI.input({ type: 'number', value: WXtra.settings().bulkPauseSeconds, min: '0' });
  const skipInvalid = UI.input({ type: 'checkbox' });
  skipInvalid.checked = true;

  const status = U.el('div', { class: 'wx-muted' });
  const bar = U.el('div', { class: 'wx-progress' }, [U.el('i', { style: { width: '0%' } })]);

  const importBtn = UI.button('Importar CSV', async () => {
    const r = await WXtra.invoke('bulk:pick-file');
    if (r && r.ok && r.data) { list.value = r.data.content; refreshCount(); }
  }, 'ghost sm');

  const refreshCount = () => {
    const parsed = U.parseList(list.value);
    status.textContent = WXtra.t('dynamic.recipientsDetected', { count: parsed.length });
  };
  list.addEventListener('input', U.debounce(refreshCount, 250));

  const m = UI.modal({
    title: 'Envio em massa',
    width: '620px',
    body: U.el('div', {}, [
      U.el('div', { class: 'wx-row', style: { justifyContent: 'space-between', marginBottom: '6px' } }, [
        U.el('label', { style: { fontSize: '12px', color: 'var(--wx-fg2)' } }, ['Lista (numero,nome,coluna...)']),
        importBtn
      ]),
      list,
      status,
      U.el('div', { class: 'wx-sep' }),
      UI.field('Mensagem', text),
      U.el('p', { class: 'wx-muted' }, ['Variaveis: {{nome}} {{primeironome}} {{telefone}} {{saudacao}} {{data}} {{hora}} e qualquer coluna do CSV.']),
      U.el('div', { class: 'wx-sep' }),
      U.el('div', { class: 'wx-row' }, [
        U.el('div', { style: { flex: '1' } }, [UI.field('Delay min (ms)', minD)]),
        U.el('div', { style: { flex: '1' } }, [UI.field('Delay max (ms)', maxD)])
      ]),
      U.el('div', { class: 'wx-row' }, [
        U.el('div', { style: { flex: '1' } }, [UI.field('Pausar a cada N', pauseEvery)]),
        U.el('div', { style: { flex: '1' } }, [UI.field('Pausa (segundos)', pauseSecs)])
      ]),
      U.el('label', { class: 'wx-row', style: { fontSize: '12.5px' } }, [skipInvalid, U.el('span', {}, ['Verificar se o numero tem WhatsApp antes de enviar'])]),
      bar,
      U.el('p', { class: 'wx-muted' }, ['⚠ Envios em massa podem levar ao bloqueio da conta. Use com moderacao e apenas para contatos que autorizaram.'])
    ]),
    actions: [
      { label: 'Fechar', kind: 'ghost' },
      {
        label: 'Iniciar envio',
        onClick: async ({ close }) => {
          const recipients = U.parseList(list.value);
          if (!recipients.length) return UI.toast('Nenhum destinatario', 'err');
          if (!text.value.trim()) return UI.toast('Escreva a mensagem', 'err');
          if (WXtra.settings().confirmBeforeSendBulk) {
            const ok = await UI.confirm('Confirmar envio', WXtra.t('dynamic.confirmRecipients', { count: recipients.length }));
            if (!ok) return;
          }
          close();
          T.runBulk(recipients, text.value, {
            minDelay: +minD.value, maxDelay: +maxD.value,
            pauseEvery: +pauseEvery.value, pauseSeconds: +pauseSecs.value,
            check: skipInvalid.checked
          });
        }
      }
    ]
  });
  refreshCount();
  return m;
};

T.runBulk = async function (recipients, template, opts) {
  const st = WXtra.state.bulk;
  if (st.running) return UI.toast('Ja existe um envio em andamento', 'warn');
  Object.assign(st, { running: true, paused: false, cancel: false, sent: 0, failed: 0, total: recipients.length, log: [] });

  UI.togglePanel(true);
  UI.openTab('bulk');

  for (let i = 0; i < recipients.length; i++) {
    if (st.cancel) break;
    while (st.paused && !st.cancel) await U.sleep(500);

    const r = recipients[i];
    try {
      if (opts.check) {
        const chk = await WA.checkNumber(r.phone);
        if (chk.exists === false) throw new Error('sem WhatsApp');
      }
      const body = U.template(template, r.vars, { name: r.name, phone: r.phone });
      await WA.sendText(r.phone, body);
      st.sent++;
      st.log.unshift({ phone: r.phone, name: r.name, ok: true, at: Date.now() });
    } catch (err) {
      st.failed++;
      st.log.unshift({ phone: r.phone, name: r.name, ok: false, error: err.message, at: Date.now() });
    }

    if (UI.activeTab === 'bulk') UI.refreshTab();

    if (opts.pauseEvery && (i + 1) % opts.pauseEvery === 0 && i < recipients.length - 1) {
      UI.toast(`Pausa de ${opts.pauseSeconds}s para evitar bloqueio`, 'warn');
      for (let s = 0; s < opts.pauseSeconds && !st.cancel; s++) await U.sleep(1000);
    } else if (i < recipients.length - 1) {
      await U.sleep(U.rand(opts.minDelay || 4000, opts.maxDelay || 9000));
    }
  }

  st.running = false;
  WXtra.invoke('bulk:log', { total: st.total, sent: st.sent, failed: st.failed });
  UI.toast(WXtra.t('dynamic.bulkFinished', { sent: st.sent, failed: st.failed }), st.failed ? 'warn' : null, 6000);
  if (UI.activeTab === 'bulk') UI.refreshTab();
};

// =========================================================== exportacoes
T.exportContacts = async function () {
  UI.toast('Carregando contatos...');
  try {
    const list = await WA.listContacts();
    const rows = [WXtra.t('csv.contactsHeaders')];
    for (const c of list) rows.push([c.phone, c.name, c.pushname, c.isMyContact ? WXtra.t('csv.yes') : WXtra.t('csv.no'), c.isBusiness ? WXtra.t('csv.yes') : WXtra.t('csv.no')]);
    await T.saveCsv(WXtra.t('csv.contactsFilename'), rows);
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

/** Sem argumentos usa o grupo aberto; com id, exporta qualquer grupo. */
T.exportGroupMembers = async function (groupId, groupName) {
  try {
    let id = groupId;
    let name = groupName;
    if (!id) {
      const chat = await WA.getActiveChat();
      if (!chat || !chat.isGroup) return UI.toast('Abra um grupo primeiro', 'err');
      id = chat.id;
      name = chat.name;
    }
    UI.toast('Carregando membros...');
    const members = await WA.getGroupMembers(id);
    const rows = [WXtra.t('csv.groupHeaders')];
    for (const m of members) rows.push([m.phone, m.name, m.isAdmin ? WXtra.t('csv.yes') : WXtra.t('csv.no')]);
    await T.saveCsv(WXtra.t('csv.groupFilename', { name: String(name || 'group').replace(/[^\w-]/g, '_') }), rows);
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

T.exportChat = async function () {
  try {
    const chat = await WA.getActiveChat();
    if (!chat) return UI.toast('Abra uma conversa primeiro', 'err');
    UI.toast(WXtra.ts('Lendo a conversa inteira… isso pode demorar'));
    // -1 pede tudo o que o WhatsApp conseguir carregar; o teto anterior de 1000
    // cortava conversas antigas no meio.
    const msgs = await WA.getMessages(chat.id, -1);
    const rows = [WXtra.t('csv.chatHeaders')];
    for (const m of msgs) rows.push([m.t ? U.fmtDate(m.t) : '', m.fromMe ? WXtra.t('csv.me') : (m.author || chat.name), m.type, m.body]);
    await T.saveCsv(WXtra.t('csv.chatFilename', { name: String(chat.name || 'chat').replace(/[^\w-]/g, '_') }), rows);
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

T.saveCsv = async function (name, rows) {
  const content = '﻿' + U.csv(rows);
  const r = await WXtra.invoke('export:save', { suggestedName: name, content });
  if (r && r.ok && r.data) UI.toast(WXtra.t('dynamic.savedTo', { path: r.data }), null, 5000);
};

// =========================================================== relatorios
/** Duracao legivel: 2h 15min, 8min, 42s. */
function humanMs(ms) {
  const s = Math.round((Number(ms) || 0) / 1000);
  if (s <= 0) return '—';
  if (s < 60) return s + 's';
  const m = Math.round(s / 60);
  if (m < 60) return m + 'min';
  const h = Math.floor(m / 60);
  return h + 'h' + (m % 60 ? ' ' + (m % 60) + 'min' : '');
}

/**
 * O WhatsApp devolve o resultado da ligacao em ingles, cru. Sem esta tabela o
 * relatorio em portugues mostrava "Completed"/"AcceptedElsewhere".
 */
const CALL_OUTCOMES = {
  Completed: 'Atendida',
  Missed: 'Perdida',
  Rejected: 'Recusada',
  Failed: 'Falhou',
  AcceptedElsewhere: 'Atendida em outro aparelho',
  Canceled: 'Cancelada',
  Cancelled: 'Cancelada'
};

function callOutcome(outcome) {
  if (!outcome) return '—';
  const known = CALL_OUTCOMES[outcome];
  return known ? WXtra.ts(known) : outcome;
}

const PERIODS = [
  { days: 1, label: 'Hoje' },
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 0, label: 'Tudo' }
];

T.openReports = function () {
  let days = 7;
  const body = U.el('div');
  const tabs = U.el('div', { class: 'wx-chips', style: { marginBottom: '10px' } });
  const holder = U.el('div');

  const since = () => {
    if (!days) return 0;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1));
    return d.getTime();
  };

  const drawTabs = () => {
    tabs.innerHTML = '';
    for (const p of PERIODS) {
      // Dentro dos nossos modais o clique direto basta — o delegate do NAV so
      // aceita evento confiavel e existe para sobreviver aos renders do React.
      tabs.appendChild(U.el('button', {
        class: 'wx-chip-btn' + (p.days === days ? ' on' : ''), type: 'button',
        onclick: () => { days = p.days; drawTabs(); load(); }
      }, [WXtra.ts(p.label)]));
    }
  };

  const load = async () => {
    holder.innerHTML = '';
    holder.appendChild(U.el('div', { class: 'wx-empty' }, [WXtra.ts('Calculando…')]));

    const res = await WXtra.invoke('db:report', { since: since() });
    holder.innerHTML = '';
    if (!res || !res.ok) {
      holder.appendChild(U.el('div', { class: 'wx-empty' }, [
        WXtra.ts('Não foi possível ler o histórico. Reinicie o app e tente de novo.')
      ]));
      return;
    }
    const data = prepareReport(res.data);
    const calls = WA.recentCalls(500).filter((c) => c.t >= since());

    // --- resumo
    const t = data.totals || {};
    holder.appendChild(U.el('div', { class: 'wx-report-grid' }, [
      reportBox(WXtra.ts('Conversas'), t.chats || 0),
      reportBox(WXtra.ts('Recebidas'), t.received || 0),
      reportBox(WXtra.ts('Enviadas'), t.sent || 0),
      reportBox(WXtra.ts('Resposta média'), humanMs(t.avgReply)),
      reportBox(WXtra.ts('Sem resposta'), t.pending || 0),
      reportBox(WXtra.ts('Ligações'), calls.length)
    ]));

    // --- meu tempo de resposta, contato por contato
    const answered = data.chats.filter((c) => c.myReply.count)
      .sort((a, b) => b.myReply.avg - a.myReply.avg);
    holder.appendChild(U.el('h4', { class: 'wx-report-title' }, [WXtra.ts('Meu tempo de resposta, contato por contato')]));
    if (!answered.length) {
      holder.appendChild(U.el('div', { class: 'wx-empty' }, [WXtra.ts('Nenhuma resposta sua no período.')]));
    } else {
      holder.appendChild(U.el('p', { class: 'wx-muted' }, [
        WXtra.ts('No geral: média de {avg}, mediana {med}, em {n} respostas')
          .replace('{avg}', humanMs(data.replies.avg))
          .replace('{med}', humanMs(data.replies.median))
          .replace('{n}', data.replies.count)
      ]));
      const bloco = (list, title) => {
        if (!list.length) return;
        holder.appendChild(U.el('h5', { class: 'wx-report-sub' }, [title + ' · ' + list.length]));
        holder.appendChild(reportTable(
          [WXtra.ts('Conversa'), WXtra.ts('Respostas'), WXtra.ts('Média'), WXtra.ts('Mediana'),
            WXtra.ts('Pior'), WXtra.ts('Eles respondem em')],
          list.slice(0, 30).map((c) => [
            niceName(c) + (c.pending ? ' ⚠' : ''),
            String(c.myReply.count),
            humanMs(c.myReply.avg),
            humanMs(c.myReply.median),
            humanMs(c.myReply.worst),
            c.theirReply.count ? humanMs(c.theirReply.median) : '—'
          ])
        ));
      };
      bloco(answered.filter((c) => !c.isGroup), WXtra.ts('Contatos'));
      bloco(answered.filter((c) => c.isGroup), WXtra.ts('Grupos'));
    }

    // --- quem ainda espera
    const waiting = data.chats.filter((c) => c.pending)
      .sort((a, b) => (a.pendingSince || 0) - (b.pendingSince || 0));
    if (waiting.length) {
      holder.appendChild(U.el('h4', { class: 'wx-report-title' }, [WXtra.ts('Esperando sua resposta')]));
      holder.appendChild(reportTable(
        [WXtra.ts('Conversa'), WXtra.ts('Última mensagem deles'), WXtra.ts('Esperando há')],
        waiting.slice(0, 20).map((c) => [
          niceName(c),
          c.pendingSince ? U.fmtDate(c.pendingSince) : '',
          humanMs(Date.now() - (c.pendingSince || Date.now()))
        ])
      ));
    }

    // --- ligacoes
    holder.appendChild(U.el('h4', { class: 'wx-report-title' }, [WXtra.ts('Ligações')]));
    if (!calls.length) {
      holder.appendChild(U.el('div', { class: 'wx-empty' }, [WXtra.ts('Nenhuma ligação no período.')]));
    } else {
      const totalMs = calls.reduce((sum, c) => sum + c.duration, 0) * 1000;
      holder.appendChild(U.el('p', { class: 'wx-muted' }, [
        WXtra.ts('{n} ligações · {t} no total · {m} não atendidas')
          .replace('{n}', calls.length).replace('{t}', humanMs(totalMs))
          .replace('{m}', calls.filter((c) => c.outcome === 'Missed').length)
      ]));
      holder.appendChild(reportTable(
        [WXtra.ts('Quando'), WXtra.ts('Contato'), WXtra.ts('Tipo'), WXtra.ts('Resultado'), WXtra.ts('Duração')],
        calls.slice(0, 40).map((c) => [
          U.fmtDate(c.t), c.name,
          (c.outgoing ? '↗ ' : '↙ ') + (c.video ? WXtra.ts('vídeo') : WXtra.ts('voz')),
          callOutcome(c.outcome),
          c.duration ? humanMs(c.duration * 1000) : '—'
        ])
      ));
    }
  };

  drawTabs();
  load();
  body.appendChild(tabs);
  body.appendChild(holder);

  return UI.modal({
    title: WXtra.ts('Relatórios'),
    width: 720,
    body,
    actions: [
      { label: WXtra.ts('Planilha (CSV)'), kind: 'ghost', onClick: () => T.exportReport(since()) },
      { label: WXtra.ts('Baixar relatório'), onClick: () => T.exportReportHtml(since()) }
    ]
  });
};

function reportBox(label, value) {
  return U.el('div', { class: 'wx-report-box' }, [
    U.el('strong', {}, [String(value)]),
    U.el('span', {}, [label])
  ]);
}

function reportTable(head, rows) {
  return U.el('table', { class: 'wx-report-table' }, [
    U.el('thead', {}, [U.el('tr', {}, head.map((h) => U.el('th', {}, [h])))]),
    U.el('tbody', {}, rows.map((cols) => U.el('tr', {}, cols.map((v, i) => U.el('td', {
      class: i ? 'num' : ''
    }, [v])))))
  ]);
}

/**
 * Nome apresentavel: o banco guarda o nome que existia quando a mensagem
 * chegou, entao conversas antigas ficam com id cru. O ChatStore tem o atual.
 */
function niceName(chat) {
  const raw = String(chat.chatName || '').trim();
  const bare = String(chat.chatId || '').split('@')[0];
  const looksId = !raw || raw === bare || /^\d{8,}$/.test(raw);
  if (!looksId) return raw;
  try {
    const store = WA.store('ChatStore');
    const model = store && store.get ? store.get(chat.chatId) : null;
    const name = model && (model.formattedTitle || model.name);
    if (name) return name;
  } catch (_) {}
  return raw || bare;
}

/**
 * Ajusta o relatorio com o que o WhatsApp sabe agora.
 *
 * O banco local so tem o que foi gravado; uma resposta sua que nao chegou a ser
 * registrada deixava a conversa marcada como "esperando" para sempre. O
 * ChatStore sabe quem mandou a ultima mensagem, entao ele desempata. Status e
 * canais tambem caem fora aqui, para valer antes mesmo de reiniciar o app.
 */
function prepareReport(data) {
  const store = WA.store('ChatStore');
  const isChat = (id) => id && !String(id).includes('status@broadcast') && !String(id).endsWith('@newsletter');

  data.chats = (data.chats || []).filter((c) => isChat(c.chatId));
  for (const chat of data.chats) {
    // O sufixo do id e mais confiavel que a marca gravada na epoca
    chat.isGroup = /@g\.us$/.test(chat.chatId);
    if (!chat.pending) continue;
    try {
      const live = store && store.get ? store.get(chat.chatId) : null;
      if (!live) continue;
      const last = live.msgs && live.msgs.last ? live.msgs.last() : null;
      const mineLast = !!(last && last.id && last.id.fromMe)
        || !!(live.lastReceivedKey && live.lastReceivedKey.fromMe);
      if (mineLast) chat.pending = false;
    } catch (_) {}
  }
  data.totals = data.totals || {};
  data.totals.pending = data.chats.filter((c) => c.pending).length;
  data.totals.groups = data.chats.filter((c) => c.isGroup).length;
  data.totals.contacts = data.chats.length - data.totals.groups;
  data.totals.chats = data.chats.length;
  return data;
}

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Rotulos dos tipos de mensagem, usados na transcricao e no relatorio. */
const TYPE_LABELS = {
  chat: 'texto', image: 'imagem', video: 'vídeo', ptt: 'áudio', audio: 'áudio',
  document: 'documento', sticker: 'figurinha', location: 'localização', vcard: 'contato'
};

/** Estilo compartilhado por todos os arquivos HTML exportados. */
// A fonte precisa da variante de emoji: sem "Segoe UI Emoji" os emojis viram
// quadradinhos no arquivo exportado.
const DOC_CSS = `:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;padding:32px;background:#f6f7f8;color:#111b21;
  font:14px/1.5 "Segoe UI","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",
       Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:1000px;margin:0 auto}
h1{margin:0 0 4px;font-size:22px}
.meta{color:#667781;font-size:13px;margin-bottom:22px}
h2{margin:26px 0 10px;font-size:15px}
h3{margin:18px 0 8px;font-size:13px;font-weight:600}
h3 small{color:#667781;font-weight:400;margin-left:8px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e3e6e8;
  border-radius:10px;overflow:hidden;font-size:13px}
th{text-align:left;background:#f0f2f5;color:#54656f;font-weight:600;font-size:12px;padding:8px 10px}
td{padding:8px 10px;border-top:1px solid #eef0f1;vertical-align:top}
td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
tfoot td{background:#f0f2f5;font-weight:600;border-top:2px solid #d8dcde}
tr.pending td{background:#fff8e6}
tr.missed td{color:#b03a48}
tr.mine td{background:#f0fbf3}
.day{margin:20px 0 8px;color:#54656f;font-size:12px;font-weight:600;
  background:#e9edef;display:inline-block;padding:3px 10px;border-radius:999px}
footer{margin-top:28px;color:#8696a0;font-size:11.5px;text-align:center}
@media print{body{background:#fff;padding:0}table{break-inside:auto}}`;

/** Documento HTML pronto: mesmo cabecalho e rodape em todas as exportacoes. */
function htmlDoc(title, meta, body, extraCss) {
  return `<!doctype html><html lang="${esc(WXtra.locale)}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${esc(title)}</title><style>${DOC_CSS}${extraCss || ''}</style></head>
<body><div class="wrap"><h1>${esc(title)}</h1><div class="meta">${esc(meta)}</div>
${body}
<footer>WhatsApp Xtra · ${esc(WXtra.ts('gerado em'))} ${esc(U.fmtDate(Date.now()))}</footer>
</div></body></html>`;
}

async function saveDoc(name, content) {
  const r = await WXtra.invoke('export:save', { suggestedName: name, content });
  if (r && r.ok && r.data) UI.toast(WXtra.t('dynamic.savedTo', { path: r.data }), null, 5000);
  return r;
}

/** Transcricao da conversa em HTML, com separador de dia e balao por lado. */
T.exportChatHtmlRange = async function (chatId, chatName, fromTs, toTs) {
  if (!chatId) return UI.toast(WXtra.ts('Escolha a conversa'), 'err');
  UI.toast(WXtra.ts('Lendo a conversa inteira… isso pode demorar'));
  try {
    const all = await WA.getMessages(chatId, -1);
    const msgs = all.filter((m) => {
      const t = m.t || 0;
      return (!fromTs || t >= fromTs) && (!toTs || t <= toTs);
    });
    if (!msgs.length) return UI.toast(WXtra.ts('Nenhuma mensagem no período escolhido'), 'warn');

    // Sempre tenta a midia original — a miniatura embutida no `body` e pequena
    // e serve so de reserva, senao as fotos saem borradas. Os tetos existem
    // para uma conversa longa nao virar um arquivo de centenas de MB.
    const VISUAL = new Set(['image', 'sticker']);
    const MAX_ARQUIVO = 1.5 * 1024 * 1024;
    const ORCAMENTO = 40 * 1024 * 1024;
    let gasto = 0;
    let baixadas = 0;
    for (const m of msgs) {
      if (!VISUAL.has(m.type) || baixadas >= 200 || gasto > ORCAMENTO) continue;
      const data = await WA.downloadMedia(m.id, MAX_ARQUIVO);
      if (!data) continue;                 // grande demais: fica a miniatura
      if (gasto + data.length > ORCAMENTO) continue;
      m.thumb = data;
      gasto += data.length;
      baixadas++;
    }

    const isGroup = /@g\.us$/.test(chatId);
    const quem = (m) => {
      if (m.fromMe) return WXtra.t('csv.me');
      // Em conversa de duas pessoas o autor e sempre o proprio contato
      return isGroup ? WA.authorName(m.author) : (chatName || WA.authorName(m.author));
    };

    let dia = '';
    const linhas = msgs.map((m) => {
      const d = new Date(m.t || 0);
      const chave = d.toLocaleDateString(WXtra.locale);
      const sep = chave !== dia ? `</tbody></table><div class="day">${esc(chave)}</div>
        <table><tbody>` : '';
      dia = chave;
      const rotulo = m.type && m.type !== 'chat' && !m.thumb
        ? `<span class="tag">${esc(WXtra.ts(TYPE_LABELS[m.type] || m.type))}</span> ` : '';
      const midia = m.thumb
        ? `<img class="media ${m.type === 'sticker' ? 'sticker' : ''}" src="${m.thumb}" alt="">` : '';
      return `${sep}<tr class="${m.fromMe ? 'mine' : ''}">
        <td class="n">${esc(d.toLocaleTimeString(WXtra.locale, { hour: '2-digit', minute: '2-digit' }))}</td>
        <td>${esc(quem(m))}</td>
        <td>${rotulo}${esc(m.body || '')}${midia}</td>
      </tr>`;
    }).join('');

    const periodo = fromTs || toTs
      ? `${fromTs ? U.fmtDate(fromTs) : '…'} → ${toTs ? U.fmtDate(toTs) : '…'}`
      : WXtra.ts('Todo o histórico');

    // Legenda com os dois lados: quem escreveu o quê fica claro depois, mesmo
    // para quem abrir o arquivo sem conhecer a conversa.
    const [card, meu] = await Promise.all([WA.contactCard(chatId), WA.myCard()]);
    const pessoa = (titulo, c) => `<div class="pessoa">
      <span>${esc(WXtra.ts('Nome'))}: <b>${esc(titulo)}</b></span>
      <span>${esc(WXtra.ts('Nome no WhatsApp'))}: <b>${esc(c.pushname || '—')}</b></span>
      ${c.members ? `<span>${esc(WXtra.ts('Participantes'))}: <b>${c.members}</b></span>` : ''}
      <span>${esc(WXtra.ts('Telefone'))}: <b>${esc(c.phone ? WA.formatPhone(c.phone) : '—')}</b></span>
      ${c.username ? `<span>${esc(WXtra.ts('Usuário'))}: <b>@${esc(c.username)}</b></span>` : ''}
      <span>ID: <b>${esc(c.id || '')}</b></span>
    </div>`;

    const ficha = pessoa(card.saved || chatName || chatId, card)
      + pessoa(WXtra.t('csv.me'), meu);

    const body = `<div class="ficha">${ficha}</div>
      <p class="meta">${esc(WXtra.ts('{n} mensagens').replace('{n}', msgs.length))}</p>
      <table><tbody>${linhas}</tbody></table>`;
    const safe = String(chatName || chatId).replace(/[^\w-]/g, '_').slice(0, 40);
    await saveDoc(`conversa-${safe}.html`, htmlDoc(chatName || chatId, periodo, body, `
.day{margin-top:22px}
.ficha{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;
  margin:-10px 0 16px;padding:12px 14px;background:#fff;border:1px solid #e3e6e8;
  border-radius:10px;color:#667781;font-size:12px}
.pessoa{display:flex;flex-direction:column;gap:2px;min-width:0}
.pessoa span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ficha b{color:#111b21;font-weight:600}
.media{display:block;margin-top:6px;max-width:240px;max-height:240px;border-radius:8px}
.media.sticker{max-width:120px;max-height:120px;border-radius:0}
.tag{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:999px;
  background:#e9edef;color:#54656f;font-size:10.5px}`));
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

/**
 * Relatorio em HTML: um CSV com varias secoes vira uma tabela sem sentido no
 * Excel (cabecalho no meio do arquivo). Em HTML cada secao tem sua tabela, abre
 * em qualquer navegador e imprime em PDF direto.
 */
T.exportReportHtml = async function (since) {
  const res = await WXtra.invoke('db:report', { since });
  if (!res || !res.ok) {
    return UI.toast(WXtra.ts('Não foi possível ler o histórico. Reinicie o app e tente de novo.'), 'err', 7000);
  }
  const data = prepareReport(res.data);
  const t = data.totals || {};
  const calls = WA.recentCalls(1000).filter((c) => c.t >= since);
  const account = (WXtra.state.accounts || []).find((a) => a.id === WXtra.state.accountId);

  const card = (label, value, hint) => `<div class="card"><b>${esc(value)}</b><span>${esc(label)}</span>${
    hint ? `<small>${esc(hint)}</small>` : ''}</div>`;

  // Variacao contra o periodo anterior de mesmo tamanho
  const delta = (now, before) => {
    if (before == null || !before) return '';
    const pct = Math.round(((now - before) / before) * 100);
    if (!pct) return WXtra.ts('igual ao período anterior');
    return (pct > 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% ' + WXtra.ts('vs. período anterior');
  };

  /**
   * Barras em HTML puro. Cada coluna tem um trilho de altura fixa: sem ele,
   * barras pequenas viravam risquinhos soltos e os rotulos dançavam de altura.
   * Com 24 colunas nao cabe numero em cada uma — o valor vai no `title`.
   */
  const barChart = (items, labelOf, opts) => {
    const o = opts || {};
    const total = (x) => (x.received || 0) + (x.sent || 0);
    const peak = Math.max(1, ...items.map(total));
    return `<div class="bars">${items.map((item) => {
      const rec = item.received || 0;
      const sent = item.sent || 0;
      const pct = (v) => (v ? Math.max(3, Math.round((v / peak) * 100)) : 0);
      return `<div class="bar" title="${esc(o.titleOf ? o.titleOf(item) : labelOf(item))} — ${
        esc(WXtra.ts('recebidas'))}: ${rec} · ${esc(WXtra.ts('enviadas'))}: ${sent}">
        <div class="track">
          ${sent ? `<i class="out" style="height:${pct(sent)}%"></i>` : ''}
          ${rec ? `<i class="in" style="height:${pct(rec)}%"></i>` : ''}
        </div>
        ${o.values === false ? '' : `<b>${total(item) || ''}</b>`}
        <span>${esc(labelOf(item))}</span></div>`;
    }).join('')}</div>`;
  };

  const legend = `<span class="legend"><i class="in"></i>${esc(WXtra.ts('recebidas'))}
    <i class="out"></i>${esc(WXtra.ts('enviadas'))}</span>`;

  // Formato antigo (um numero por hora) ainda aparece se o processo principal
  // nao tiver sido reiniciado; normaliza para o formato com direcao.
  const hours = (data.byHour || []).map((x, h) => (typeof x === 'number'
    ? { h, received: x, sent: 0 }
    : { h: x.h != null ? x.h : h, received: x.received || 0, sent: x.sent || 0 }));
  const peakIn = hours.slice().sort((a, b) => b.received - a.received)[0] || { h: 0, received: 0 };
  const peakOut = hours.slice().sort((a, b) => b.sent - a.sent)[0] || { h: 0, sent: 0 };


  // So quem teve conversa de verdade: a media de resposta nao existe em quem eu
  // nunca respondi (esses ja aparecem em "Esperando sua resposta"). Contatos e
  // grupos vao em tabelas separadas — a dinamica de resposta e outra: em grupo
  // ninguem cobra resposta individual.
  const answered = data.chats.filter((c) => c.myReply.count)
    .sort((a, b) => b.myReply.avg - a.myReply.avg);

  const replyTable = (list, title) => {
    if (!list.length) return '';
    const all = [];
    for (const c of list) for (let i = 0; i < c.myReply.count; i++) all.push(c.myReply.avg);
    const totalReplies = list.reduce((s, c) => s + c.myReply.count, 0);
    const weighted = list.reduce((s, c) => s + c.myReply.avg * c.myReply.count, 0);
    const worst = Math.max(...list.map((c) => c.myReply.worst));
    return `<h3>${esc(title)} <small>${list.length}</small></h3>
    <table><thead><tr>
      <th>${esc(WXtra.ts('Conversa'))}</th>
      <th>${esc(WXtra.ts('Recebidas'))}</th><th>${esc(WXtra.ts('Enviadas'))}</th>
      <th>${esc(WXtra.ts('Respostas'))}</th><th>${esc(WXtra.ts('Média'))}</th>
      <th>${esc(WXtra.ts('Mediana'))}</th><th>${esc(WXtra.ts('Pior'))}</th>
      <th>${esc(WXtra.ts('Eles respondem em'))}</th>
    </tr></thead><tbody>${list.map((c) => `<tr class="${c.pending ? 'pending' : ''}">
      <td>${esc(niceName(c))}${c.pending ? ' <i title="' + esc(WXtra.ts('Aguardando sua resposta')) + '">⚠</i>' : ''}</td>
      <td class="n">${c.received}</td><td class="n">${c.sent}</td>
      <td class="n">${c.myReply.count}</td>
      <td class="n"><b>${esc(humanMs(c.myReply.avg))}</b></td>
      <td class="n">${esc(humanMs(c.myReply.median))}</td>
      <td class="n">${esc(humanMs(c.myReply.worst))}</td>
      <td class="n">${c.theirReply.count ? esc(humanMs(c.theirReply.median)) : '—'}</td>
    </tr>`).join('')}</tbody>
    <tfoot><tr>
      <td>${esc(WXtra.ts('Subtotal'))}</td>
      <td class="n">${list.reduce((s, c) => s + c.received, 0)}</td>
      <td class="n">${list.reduce((s, c) => s + c.sent, 0)}</td>
      <td class="n">${totalReplies}</td>
      <td class="n"><b>${esc(humanMs(totalReplies ? weighted / totalReplies : 0))}</b></td>
      <td class="n">—</td>
      <td class="n">${esc(humanMs(worst))}</td>
      <td class="n">—</td>
    </tr></tfoot></table>`;
  };

  // Ligacoes agrupadas por dia, com o total falado de cada um
  const byDay = new Map();
  for (const call of calls) {
    const key = new Date(call.t).toLocaleDateString(WXtra.locale);
    if (!byDay.has(key)) byDay.set(key, { calls: [], secs: 0, missed: 0 });
    const day = byDay.get(key);
    day.calls.push(call);
    day.secs += call.duration || 0;
    if (call.outcome === 'Missed') day.missed++;
  }
  const callBlocks = Array.from(byDay.entries()).map(([day, info]) => `
    <h3>${esc(day)} <small>${esc(WXtra.ts('{n} ligações · {t} · {m} não atendidas')
      .replace('{n}', info.calls.length)
      .replace('{t}', humanMs(info.secs * 1000))
      .replace('{m}', info.missed))}</small></h3>
    <table><thead><tr>
      <th>${esc(WXtra.ts('Hora'))}</th><th>${esc(WXtra.ts('Contato'))}</th>
      <th>${esc(WXtra.ts('Direção'))}</th><th>${esc(WXtra.ts('Tipo'))}</th>
      <th>${esc(WXtra.ts('Resultado'))}</th><th>${esc(WXtra.ts('Duração'))}</th>
    </tr></thead><tbody>${info.calls.map((c) => `<tr class="${c.outcome === 'Missed' ? 'missed' : ''}">
      <td>${esc(new Date(c.t).toLocaleTimeString(WXtra.locale, { hour: '2-digit', minute: '2-digit' }))}</td>
      <td>${esc(c.name)}</td>
      <td>${c.outgoing ? '↗ ' + WXtra.ts('feita') : '↙ ' + WXtra.ts('recebida')}</td>
      <td>${c.video ? WXtra.ts('vídeo') : WXtra.ts('voz')}</td>
      <td>${esc(callOutcome(c.outcome))}</td>
      <td class="n">${c.duration ? esc(humanMs(c.duration * 1000)) : '—'}</td>
    </tr>`).join('')}</tbody></table>`).join('');

  const html = `<!doctype html><html lang="${esc(WXtra.locale)}"><head><meta charset="utf-8">
<title>${esc(WXtra.ts('Relatório WhatsApp Xtra'))}</title><style>
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;padding:32px;background:#f6f7f8;color:#111b21;
  font:14px/1.5 "Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:1000px;margin:0 auto}
h1{margin:0 0 4px;font-size:22px}
.meta{color:#667781;font-size:13px;margin-bottom:22px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:26px}
.card{background:#fff;border:1px solid #e3e6e8;border-radius:12px;padding:12px 14px}
.card b{display:block;font-size:22px;line-height:1.2}
.card span{color:#667781;font-size:12px}
.card small{display:block;color:#8696a0;font-size:11px;margin-top:2px}
h2{margin:26px 0 10px;font-size:15px}
h3{margin:18px 0 8px;font-size:13px;font-weight:600}
h3 small{color:#667781;font-weight:400;margin-left:8px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e3e6e8;
  border-radius:10px;overflow:hidden;font-size:13px}
th{text-align:left;background:#f0f2f5;color:#54656f;font-weight:600;font-size:12px;padding:8px 10px}
td{padding:8px 10px;border-top:1px solid #eef0f1}
td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
tfoot td{background:#f0f2f5;font-weight:600;border-top:2px solid #d8dcde}
tr.pending td{background:#fff8e6}
tr.missed td{color:#b03a48}
.split{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.bars{display:flex;align-items:stretch;gap:3px;height:140px;background:#fff;
  border:1px solid #e3e6e8;border-radius:10px;padding:10px 8px}
.bar{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px}
.bar .track{flex:1;width:100%;max-width:26px;display:flex;align-items:flex-end;
  background:#eef0f1;border-radius:4px;overflow:hidden}
.bar i{display:block;width:100%;background:#25D366}
.bar i.in{background:#25D366}
.bar i.out{background:#53BDEB}
.legend{font-size:11px;font-weight:400;color:#667781;margin-left:8px}
.legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin:0 4px 0 10px;vertical-align:middle}
.legend i.in{background:#25D366}
.legend i.out{background:#53BDEB}
.bar b{font-size:9.5px;font-weight:600;color:#54656f;height:12px;line-height:12px}
/* 24 rotulos numa coluna estreita: numero puro, sem "h", para caber todos */
.bar span{font-size:8.5px;color:#8696a0;white-space:nowrap;height:11px;line-height:11px;
  letter-spacing:-.2px}
.hint{color:#667781;font-size:12px;margin:8px 0 0}
.meter{display:inline-block;width:120px;height:7px;background:#eef0f1;border-radius:4px;
  overflow:hidden;vertical-align:middle;margin-right:6px}
.meter i{display:block;height:100%;background:#25D366}
h2 small{color:#8696a0;font-weight:400;font-size:12px;margin-left:6px}
@media (max-width:760px){.split{grid-template-columns:1fr}}
footer{margin-top:28px;color:#8696a0;font-size:11.5px;text-align:center}
@media print{body{background:#fff;padding:0}.card,table{break-inside:avoid}}
</style></head><body><div class="wrap">
<h1>${esc(WXtra.ts('Relatório WhatsApp Xtra'))}</h1>
<div class="meta">${esc(account ? account.name : '')} · ${
  esc(since ? WXtra.ts('Período desde') + ' ' + U.fmtDate(since) : WXtra.ts('Todo o histórico'))
} · ${esc(WXtra.ts('gerado em')) } ${esc(U.fmtDate(Date.now()))}</div>

<div class="cards">
  ${card(WXtra.ts('Conversas'), t.chats || 0,
    WXtra.ts('{c} contatos · {g} grupos').replace('{c}', t.contacts || 0).replace('{g}', t.groups || 0))}
  ${card(WXtra.ts('Recebidas'), t.received || 0, delta(t.received, data.previous && data.previous.received))}
  ${card(WXtra.ts('Enviadas'), t.sent || 0, delta(t.sent, data.previous && data.previous.sent))}
  ${card(WXtra.ts('Resposta mediana'), humanMs(data.replies.median),
    WXtra.ts('{n} respostas').replace('{n}', data.replies.count || 0))}
  ${card(WXtra.ts('Sem resposta'), t.pending || 0, WXtra.ts('conversas esperando você'))}
  ${card(WXtra.ts('Ligações'), calls.length, humanMs(calls.reduce((s, c) => s + c.duration, 0) * 1000))}
</div>

${(() => {
  const waiting = data.chats.filter((c) => c.pending)
    .sort((a, b) => (a.pendingSince || 0) - (b.pendingSince || 0));
  if (!waiting.length) return '';
  const table = (list, title) => list.length ? `<h3>${esc(title)} <small>${list.length}</small></h3>
    <table><thead><tr>
      <th>${esc(WXtra.ts('Conversa'))}</th><th>${esc(WXtra.ts('Última mensagem deles'))}</th>
      <th>${esc(WXtra.ts('Esperando há'))}</th>
    </tr></thead><tbody>${list.map((c) => `<tr class="pending"><td>${esc(niceName(c))}</td>
      <td>${esc(c.pendingSince ? U.fmtDate(c.pendingSince) : '')}</td>
      <td class="n">${esc(humanMs(Date.now() - (c.pendingSince || Date.now())))}</td></tr>`).join('')}
    </tbody></table>` : '';
  return `<h2>${esc(WXtra.ts('Esperando sua resposta'))}</h2>
    ${table(waiting.filter((c) => !c.isGroup), WXtra.ts('Contatos'))}
    ${table(waiting.filter((c) => c.isGroup), WXtra.ts('Grupos'))}`;
})()}

<h2>${esc(WXtra.ts('Quando você conversa'))} ${legend}</h2>
<div class="split">
  <div>
    <h3>${esc(WXtra.ts('Por dia'))}</h3>
    ${barChart(data.days.slice(-14),
      (d) => new Date(d.at).toLocaleDateString(WXtra.locale, { day: '2-digit', month: '2-digit' }),
      { titleOf: (d) => new Date(d.at).toLocaleDateString(WXtra.locale) })}
    ${data.busiestReceivedDay ? `<p class="hint">${esc(WXtra.ts('Dia com mais mensagens recebidas'))}: <b>${
      esc(new Date(data.busiestReceivedDay.at).toLocaleDateString(WXtra.locale))}</b> — ${
      data.busiestReceivedDay.received}</p>` : ''}
  </div>
  <div>
    <h3>${esc(WXtra.ts('Por hora do dia'))} <small>${esc(WXtra.ts('cada barra é uma hora'))}</small></h3>
    ${barChart(hours, (x) => String(x.h),
      { values: false, titleOf: (x) => x.h + 'h — ' + (x.h + 1) + 'h' })}
    <p class="hint">${esc(WXtra.ts('Pico de recebidas'))}: <b>${peakIn.h}h</b> — ${peakIn.received} ·
      ${esc(WXtra.ts('pico de enviadas'))}: <b>${peakOut.h}h</b> — ${peakOut.sent}</p>
  </div>
</div>

<h2>${esc(WXtra.ts('Como você responde'))}</h2>
<table><thead><tr><th>${esc(WXtra.ts('Faixa'))}</th><th>${esc(WXtra.ts('Respostas'))}</th><th>${esc(WXtra.ts('Fatia'))}</th></tr></thead>
<tbody>${[
    WXtra.ts('até 5 min'), WXtra.ts('5 a 30 min'), WXtra.ts('30 min a 2h'),
    WXtra.ts('2h a 24h'), WXtra.ts('mais de 24h')
  ].map((label, i) => {
    const n = data.replies.buckets[i] || 0;
    const pct = data.replies.count ? Math.round((n / data.replies.count) * 100) : 0;
    return `<tr><td>${esc(label)}</td><td class="n">${n}</td>
      <td><span class="meter"><i style="width:${pct}%"></i></span> ${pct}%</td></tr>`;
  }).join('')}</tbody></table>
${data.replies.fastestChat ? `<p class="hint">${esc(WXtra.ts('Respondo mais rápido'))}: <b>${
  esc(niceName(data.replies.fastestChat))}</b> (${esc(humanMs(data.replies.fastestChat.myReply.median))}) ·
  ${esc(WXtra.ts('mais devagar'))}: <b>${esc(niceName(data.replies.slowestChat))}</b> (${
  esc(humanMs(data.replies.slowestChat.myReply.median))})</p>` : ''}

<h2>${esc(WXtra.ts('O que é enviado e recebido'))}</h2>
<table><thead><tr><th>${esc(WXtra.ts('Tipo'))}</th><th>${esc(WXtra.ts('Mensagens'))}</th></tr></thead>
<tbody>${Object.entries(data.byType).sort((a, b) => b[1] - a[1]).map(([type, n]) =>
    `<tr><td>${esc(WXtra.ts(TYPE_LABELS[type] || type))}</td><td class="n">${n}</td></tr>`).join('')}
</tbody></table>

<h2>${esc(WXtra.ts('Meu tempo de resposta, contato por contato'))}</h2>
${answered.length ? `
${replyTable(answered.filter((c) => !c.isGroup), WXtra.ts('Contatos'))}
${replyTable(answered.filter((c) => c.isGroup), WXtra.ts('Grupos'))}
<table class="overall"><tfoot><tr>
  <td>${esc(WXtra.ts('No geral'))}</td>
  <td class="n">${data.replies.count} ${esc(WXtra.ts('respostas'))}</td>
  <td class="n">${esc(WXtra.ts('média'))} <b>${esc(humanMs(data.replies.avg))}</b></td>
  <td class="n">${esc(WXtra.ts('mediana'))} ${esc(humanMs(data.replies.median))}</td>
  <td class="n">${esc(WXtra.ts('pior'))} ${esc(humanMs(data.replies.worst))}</td>
</tr></tfoot></table>
<p class="hint">${esc(WXtra.ts('Ordenado da resposta mais demorada para a mais rápida. A média inclui os casos extremos; a mediana mostra o comportamento típico.'))}</p>`
  : `<p>${esc(WXtra.ts('Nenhuma resposta sua no período.'))}</p>`}

<h2>${esc(WXtra.ts('Ligações'))}</h2>
${calls.length ? `<div class="cards">
  ${card(WXtra.ts('Total'), calls.length)}
  ${card(WXtra.ts('Tempo falado'), humanMs(calls.reduce((s, c) => s + c.duration, 0) * 1000))}
  ${card(WXtra.ts('Não atendidas'), calls.filter((c) => c.outcome === 'Missed').length)}
  ${card(WXtra.ts('Mais longa'), humanMs(Math.max(0, ...calls.map((c) => c.duration)) * 1000))}
  ${card(WXtra.ts('Feitas'), calls.filter((c) => c.outgoing).length)}
  ${card(WXtra.ts('Recebidas'), calls.filter((c) => !c.outgoing).length)}
</div>` : ''}
${callBlocks || `<p>${esc(WXtra.ts('Nenhuma ligação no período.'))}</p>`}

${data.deleted.total ? `<h2>${esc(WXtra.ts('Mensagens apagadas'))} <small>${data.deleted.total}</small></h2>
<table><thead><tr>
  <th>${esc(WXtra.ts('Quando'))}</th><th>${esc(WXtra.ts('Conversa'))}</th>
  <th>${esc(WXtra.ts('Autor'))}</th><th>${esc(WXtra.ts('Conteúdo'))}</th>
</tr></thead><tbody>${data.deleted.recent.map((m) => `<tr>
  <td>${esc(U.fmtDate(m.deletedAt || m.t))}</td>
  <td>${esc(m.chatName || String(m.chatId).split('@')[0])}</td>
  <td>${esc(m.authorName || '')}</td>
  <td>${esc((m.body || '').slice(0, 90))}</td></tr>`).join('')}</tbody></table>` : ''}

<footer>WhatsApp Xtra · ${esc(WXtra.ts('as medianas ignoram mensagens seguidas do mesmo lado'))}</footer>
</div></body></html>`;

  const r = await WXtra.invoke('export:save', {
    suggestedName: WXtra.ts('relatorio-whatsapp-xtra.html'),
    content: html
  });
  if (r && r.ok && r.data) UI.toast(WXtra.t('dynamic.savedTo', { path: r.data }), null, 5000);
};

/** CSV unico com resumo, tempo de resposta por conversa e ligacoes. */
T.exportReport = async function (since) {
  const res = await WXtra.invoke('db:report', { since });
  // Sem isto, uma falha no canal virava um CSV com tudo zerado — pior do que
  // erro nenhum, porque parece dado real.
  if (!res || !res.ok) {
    return UI.toast(WXtra.ts('Não foi possível ler o histórico. Reinicie o app e tente de novo.'), 'err', 7000);
  }
  const data = prepareReport(res.data);
  const calls = WA.recentCalls(1000).filter((c) => c.t >= since);
  const t = data.totals || {};

  const rows = [];
  rows.push([WXtra.ts('Relatório WhatsApp Xtra'), U.fmtDate(Date.now())]);
  rows.push([WXtra.ts('Período desde'), since ? U.fmtDate(since) : WXtra.ts('Tudo')]);
  rows.push([]);
  rows.push([WXtra.ts('Resumo')]);
  rows.push([WXtra.ts('Conversas'), t.chats || 0]);
  rows.push([WXtra.ts('Recebidas'), t.received || 0]);
  rows.push([WXtra.ts('Enviadas'), t.sent || 0]);
  rows.push([WXtra.ts('Resposta média'), humanMs(t.avgReply)]);
  rows.push([WXtra.ts('Sem resposta'), t.pending || 0]);
  rows.push([]);
  rows.push([WXtra.ts('Tempo de resposta por conversa')]);
  rows.push([WXtra.ts('Conversa'), WXtra.ts('Tipo'), WXtra.ts('Recebidas'), WXtra.ts('Enviadas'),
    WXtra.ts('Respostas'), WXtra.ts('Média'), WXtra.ts('Mediana'), WXtra.ts('Pior'),
    WXtra.ts('Eles respondem em (mediana)'), WXtra.ts('Aguardando resposta'), WXtra.ts('Última mensagem')]);
  for (const c of data.chats) {
    rows.push([
      niceName(c), c.isGroup ? WXtra.ts('grupo') : WXtra.ts('contato'),
      c.received, c.sent,
      c.myReply.count || '',
      c.myReply.count ? humanMs(c.myReply.avg) : '',
      c.myReply.count ? humanMs(c.myReply.median) : '',
      c.myReply.count ? humanMs(c.myReply.worst) : '',
      c.theirReply.count ? humanMs(c.theirReply.median) : '',
      c.pending ? WXtra.ts('sim') : '',
      c.lastAt ? U.fmtDate(c.lastAt) : ''
    ]);
  }
  rows.push([WXtra.ts('No geral'), '', data.totals.received, data.totals.sent,
    data.replies.count, humanMs(data.replies.avg), humanMs(data.replies.median), humanMs(data.replies.worst)]);
  rows.push([]);
  rows.push([WXtra.ts('Ligações')]);
  rows.push([WXtra.ts('Quando'), WXtra.ts('Contato'), WXtra.ts('Direção'), WXtra.ts('Tipo'),
    WXtra.ts('Resultado'), WXtra.ts('Duração (s)')]);
  for (const c of calls) {
    rows.push([U.fmtDate(c.t), c.name, c.outgoing ? WXtra.ts('feita') : WXtra.ts('recebida'),
      c.video ? WXtra.ts('vídeo') : WXtra.ts('voz'), callOutcome(c.outcome), c.duration || 0]);
  }

  await T.saveCsv(WXtra.ts('relatorio-whatsapp-xtra.csv'), rows);
};

// =========================================================== etiquetas e notas
/** Conversas de uma etiqueta, com nome atual vindo do ChatStore. */
T.labelChats = function (labelId) {
  const map = WXtra.state.chatLabels || {};
  const store = WA.store('ChatStore');
  const out = [];
  for (const chatId of Object.keys(map)) {
    if (!(map[chatId] || []).includes(labelId)) continue;
    let name = chatId.split('@')[0];
    let t = 0;
    try {
      const chat = store && store.get ? store.get(chatId) : null;
      if (chat) {
        name = chat.formattedTitle || chat.name || name;
        t = (Number(chat.t) || 0) * 1000;
      }
    } catch (_) {}
    out.push({ id: chatId, name, t });
  }
  return out.sort((a, b) => b.t - a.t);
};

/**
 * Filtro por etiqueta na lista de conversas. As linhas do WhatsApp nao expoem o
 * id da conversa no DOM — so o nome visivel — entao o casamento e por nome, e
 * precisa ser reaplicado a cada render da lista virtualizada.
 */
T.applyLabelFilter = function (labelId) {
  T._labelFilter = labelId || null;
  const bar = document.querySelector('.wx-label-bar');
  if (bar) {
    bar.querySelectorAll('.wx-label-chip').forEach((chip) => {
      chip.classList.toggle('on', chip.dataset.label === (labelId || ''));
    });
  }
  T.paintLabelFilter();
};

T.paintLabelFilter = function () {
  const rows = Array.from(document.querySelectorAll('#pane-side [role="row"]'));
  if (!T._labelFilter) {
    for (const row of rows) row.classList.remove('wx-label-hidden');
    return;
  }
  const names = new Set(T.labelChats(T._labelFilter).map((c) => c.name.trim()));
  for (const row of rows) {
    const title = String(row.innerText || '').split('\n')[0].trim();
    row.classList.toggle('wx-label-hidden', !names.has(title));
  }
};

/** Barra de etiquetas acima da lista, no estilo dos filtros nativos. */
T.initLabelBar = function () {
  const draw = () => {
    const side = document.querySelector('#pane-side');
    if (!side || !side.parentElement) return;
    const labels = WXtra.state.labels || [];
    let bar = document.querySelector('.wx-label-bar');

    if (!labels.length) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = U.el('div', { class: 'wx-label-bar' });
      side.parentElement.insertBefore(bar, side);
    }

    const marca = labels.map((l) => l.id + l.name + l.color).join('|') + '#' + (T._labelFilter || '');
    if (bar.dataset.marca === marca) return; // nada mudou, nao redesenha
    bar.dataset.marca = marca;
    bar.innerHTML = '';

    bar.appendChild(NAV.bindClick(U.el('button', {
      class: 'wx-label-chip' + (T._labelFilter ? '' : ' on'), 'data-label': ''
    }, [WXtra.ts('Todas')]), () => T.applyLabelFilter(null)));

    for (const label of labels) {
      const count = T.labelChats(label.id).length;
      bar.appendChild(NAV.bindClick(U.el('button', {
        class: 'wx-label-chip' + (T._labelFilter === label.id ? ' on' : ''),
        'data-label': label.id, style: { '--tag': label.color || 'var(--wx-accent)' }
      }, [
        U.el('i', {}), label.name,
        count ? U.el('b', {}, [String(count)]) : null
      ]), () => T.applyLabelFilter(T._labelFilter === label.id ? null : label.id)));
    }
  };

  const tick = U.throttle(() => { draw(); T.paintLabelFilter(); }, 400);
  U.observe(document.body, tick);
  U.every(tick, 2000);
  tick();
};

/** Central das etiquetas: criar, filtrar, abrir conversas e excluir. */
T.openLabelManager = function () {
  const body = U.el('div');

  const draw = () => {
    const labels = WXtra.state.labels || [];
    body.innerHTML = '';

    if (!labels.length) {
      body.appendChild(U.el('div', { class: 'wx-empty' }, [WXtra.ts('Nenhuma etiqueta criada ainda.')]));
    }

    for (const label of labels) {
      const chats = T.labelChats(label.id);
      const list = U.el('div', { class: 'wx-label-chats' });
      for (const chat of chats.slice(0, 8)) {
        list.appendChild(U.el('button', {
          class: 'wx-label-chat', type: 'button', onclick: () => WA.openChat(chat.id)
        }, [chat.name, U.el('span', {}, [chat.t ? U.fmtDate(chat.t) : ''])]));
      }
      if (!chats.length) list.appendChild(U.el('div', { class: 'wx-empty' }, [WXtra.ts('Nenhuma conversa com esta etiqueta.')]));

      body.appendChild(U.el('div', { class: 'wx-card' }, [
        U.el('div', { class: 'wx-row', style: { justifyContent: 'space-between' } }, [
          U.el('h4', {}, [
            U.el('i', { class: 'wx-label-dot', style: { '--tag': label.color || 'var(--wx-accent)' } }),
            label.name,
            U.el('span', { class: 'wx-muted' }, [' · ' + WXtra.ts('{n} conversas').replace('{n}', chats.length)])
          ]),
          U.el('div', { class: 'wx-row' }, [
            UI.button(WXtra.ts('Filtrar'), () => { T.applyLabelFilter(label.id); UI.toast(WXtra.ts('Lista filtrada por') + ' ' + label.name); }, 'sm ghost'),
            UI.button('🗑', async () => {
              const ok = await UI.confirm(
                WXtra.ts('Excluir etiqueta?'),
                WXtra.ts('A etiqueta some de todas as conversas. As conversas em si não são afetadas.')
              );
              if (!ok) return;
              const r = await WXtra.invoke('labels:remove', label.id);
              if (r && r.ok) {
                WXtra.state.labels = (WXtra.state.labels || []).filter((l) => l.id !== label.id);
                if (T._labelFilter === label.id) T.applyLabelFilter(null);
                UI.toast(WXtra.ts('Etiqueta excluída'));
                draw();
              } else UI.toast(WXtra.ts('Falha ao excluir'), 'err');
            }, 'sm ghost')
          ])
        ]),
        list
      ]));
    }

    // Criar nova
    const nameIn = UI.input({ placeholder: WXtra.ts('Nome da etiqueta') });
    const colorIn = U.el('input', { type: 'color', value: '#25D366', class: 'wx-color' });
    body.appendChild(U.el('div', { class: 'wx-row', style: { marginTop: '10px' } }, [
      nameIn, colorIn,
      UI.button(WXtra.ts('Criar'), async () => {
        if (!nameIn.value.trim()) return;
        const r = await WXtra.invoke('labels:save', { name: nameIn.value.trim(), color: colorIn.value });
        if (r && r.ok) { WXtra.state.labels = r.data; draw(); }
      }, 'sm')
    ]));
  };

  draw();
  return UI.modal({ title: WXtra.ts('Etiquetas'), body, width: 520 });
};

T.openLabels = async function () {
  const chat = await WA.getActiveChat();
  if (!chat) return UI.toast('Abra uma conversa', 'err');
  const labels = WXtra.state.labels || [];
  const assigned = new Set((WXtra.state.chatLabels || {})[chat.id] || []);

  const wrap = U.el('div');
  const listEl = U.el('div');
  const draw = () => {
    listEl.innerHTML = '';
    if (!labels.length) listEl.appendChild(U.el('div', { class: 'wx-empty' }, ['Nenhuma etiqueta criada ainda.']));
    for (const l of labels) {
      const cb = U.el('input', { type: 'checkbox' });
      cb.checked = assigned.has(l.id);
      cb.addEventListener('change', () => cb.checked ? assigned.add(l.id) : assigned.delete(l.id));
      listEl.appendChild(U.el('label', { class: 'wx-row', style: { padding: '6px 0' } }, [
        cb,
        U.el('span', { class: 'wx-chip', style: { background: l.color } }, [l.name])
      ]));
    }
  };
  draw();

  const nameIn = UI.input({ placeholder: 'Nova etiqueta' });
  const colorIn = UI.input({ type: 'color', value: '#25D366', style: { width: '48px', padding: '2px' } });

  wrap.appendChild(U.el('h4', { style: { margin: '0 0 8px' } }, [chat.name || chat.id]));
  wrap.appendChild(listEl);
  wrap.appendChild(U.el('div', { class: 'wx-sep' }));
  wrap.appendChild(U.el('div', { class: 'wx-row' }, [
    nameIn, colorIn,
    UI.button('Criar', async () => {
      if (!nameIn.value.trim()) return;
      const r = await WXtra.invoke('labels:save', { name: nameIn.value.trim(), color: colorIn.value });
      if (r && r.ok) { WXtra.state.labels = r.data; labels.length = 0; labels.push(...r.data); nameIn.value = ''; draw(); }
    }, 'sm')
  ]));

  UI.modal({
    title: 'Etiquetas da conversa',
    body: wrap,
    actions: [
      { label: 'Cancelar', kind: 'ghost' },
      {
        label: 'Salvar',
        onClick: async ({ close }) => {
          await WXtra.invoke('labels:assign', { chatId: chat.id, labelIds: Array.from(assigned) });
          UI.toast('Etiquetas salvas');
          close();
        }
      }
    ]
  });
};

T.openNote = async function () {
  const chat = await WA.getActiveChat();
  if (!chat) return UI.toast('Abra uma conversa', 'err');
  const ta = UI.textarea({ placeholder: 'Anotacoes privadas sobre este contato (nao sao enviadas)' });
  ta.value = (WXtra.state.notes || {})[chat.id] || '';
  ta.style.minHeight = '180px';

  UI.modal({
    title: 'Anotacao - ' + (chat.name || chat.id),
    body: ta,
    actions: [
      { label: 'Cancelar', kind: 'ghost' },
      {
        label: 'Salvar',
        onClick: async ({ close }) => {
          await WXtra.invoke('notes:set', { chatId: chat.id, text: ta.value });
          WXtra.state.notes[chat.id] = ta.value;
          UI.toast('Anotacao salva');
          close();
        }
      }
    ]
  });
};

// =========================================================== resposta rapida
/** Envia o texto digitado na janelinha de resposta rapida. */
T.quickSend = async function ({ reqId, chatId, text }) {
  try {
    if (!WA.isLoggedIn()) throw new Error('WhatsApp nao conectado');
    await WA.sendText(chatId, text, { waitForAck: true });
    WXtra.send('quick:send-result', { reqId, ok: true });
  } catch (err) {
    WXtra.send('quick:send-result', { reqId, ok: false, error: err.message || String(err) });
  }
};

// =========================================================== mensagens apagadas
T.viewDeletedMedia = async function (msgId) {
  const r = await WXtra.invoke('db:get-media', { msgId });
  if (!r || !r.ok || !r.data) return UI.toast('Midia nao disponivel', 'err');
  const { dataUrl, mimetype } = r.data;

  const box = U.el('div', { class: 'wx-lightbox' });
  const close = () => box.remove();

  let media;
  if (/^video\//.test(mimetype)) media = U.el('video', { src: dataUrl, controls: 'true', autoplay: 'true' });
  else if (/^audio\//.test(mimetype)) media = U.el('audio', { src: dataUrl, controls: 'true' });
  else if (/^image\//.test(mimetype)) media = U.el('img', { src: dataUrl });
  else media = U.el('div', { class: 'wx-card' }, [U.el('p', {}, ['Arquivo: ' + mimetype])]);

  box.appendChild(U.el('div', { style: { textAlign: 'center' } }, [
    media,
    U.el('div', { class: 'wx-row', style: { justifyContent: 'center', marginTop: '12px' } }, [
      UI.button('Salvar arquivo', async () => {
        const s = await WXtra.invoke('db:save-media', { msgId });
        if (s && s.ok && s.data) UI.toast(WXtra.t('dynamic.savedTo', { path: s.data }), null, 5000);
      }, 'sm'),
      UI.button('Fechar', close, 'sm ghost')
    ])
  ]));
  box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
  UI.root.appendChild(box);
};

T.openDeletedForChat = async function () {
  const chat = await WA.getActiveChat();
  UI.togglePanel(true);
  UI.openTab('deleted');
  if (chat) { T._deletedFilter = chat.id; UI.refreshTab(); }
};

// =========================================================== som por contato
T.openContactSound = async function () {
  const chat = await WA.getActiveChat();
  if (!chat) return UI.toast('Abra uma conversa primeiro', 'err');

  const [listRes, mapRes] = await Promise.all([
    WXtra.invoke('sound:list'),
    WXtra.invoke('sound:contacts')
  ]);
  const builtins = (listRes && listRes.ok ? listRes.data : []) || [];
  const map = (mapRes && mapRes.ok ? mapRes.data : {}) || {};
  const currentDefault = WXtra.settings().soundFile || 'builtin:notification';

  const cur = map[chat.id];

  const options = [
    { value: 'inherit', label: 'Usar o som padrao do app' },
    { value: 'none', label: 'Silenciar este contato' },
    ...builtins.map((b) => ({ value: b.id, label: b.builtin ? b.label : '🎵 ' + b.label }))
  ];
  // Referencia antiga por caminho (antes da importacao): mantem selecionavel
  if (cur && cur !== 'none' && !options.some((o) => o.value === cur)) {
    options.push({ value: cur, label: 'Arquivo: ' + String(cur).split(/[\\/]/).pop() });
  }

  const sel = UI.select(options, cur || 'inherit');

  const pickBtn = UI.button('Escolher arquivo...', async () => {
    const r = await WXtra.invoke('sound:pick');
    if (!r || !r.ok) return UI.toast((r && r.error) || 'Falha ao importar', 'err');
    if (!r.data) return; // cancelado
    // O arquivo foi copiado para dentro do app: guardamos o id, nao o caminho
    if (!Array.from(sel.options).some((o) => o.value === r.data.id)) {
      sel.appendChild(U.el('option', { value: r.data.id }, ['🎵 ' + r.data.name]));
    }
    sel.value = r.data.id;
  }, 'sm ghost');

  const testBtn = UI.button('▶ Testar', () => {
    const v = sel.value;
    WXtra.invoke('sound:preview', v === 'inherit' ? currentDefault : v);
  }, 'sm ghost');

  UI.modal({
    title: 'Som de notificacao — ' + (chat.name || chat.id),
    body: U.el('div', {}, [
      UI.field('Som', sel),
      U.el('div', { class: 'wx-row' }, [pickBtn, testBtn]),
      U.el('p', { class: 'wx-muted', style: { marginTop: '10px' } }, [
        'O som escolhido toca somente nas mensagens desta conversa. Palavras-chave continuam usando o som de alerta.'
      ])
    ]),
    actions: [
      { label: 'Cancelar', kind: 'ghost' },
      {
        label: 'Salvar',
        onClick: async ({ close }) => {
          await WXtra.invoke('sound:set-contact', { chatId: chat.id, value: sel.value });
          UI.toast('Som atualizado');
          close();
        }
      }
    ]
  });
};

// =========================================================== menu de exportacao
/**
 * Exporta uma conversa qualquer — nao so a aberta — com recorte de periodo.
 * `count: -1` pede todo o historico que o WhatsApp conseguir carregar; o filtro
 * por data e feito depois, ja que o store nao aceita intervalo.
 */
T.exportChatRange = async function (chatId, chatName, fromTs, toTs) {
  if (!chatId) return UI.toast(WXtra.ts('Escolha a conversa'), 'err');
  UI.toast(WXtra.ts('Lendo a conversa inteira… isso pode demorar'));
  try {
    const all = await WA.getMessages(chatId, -1);
    const msgs = all.filter((m) => {
      const t = m.t || 0;
      return (!fromTs || t >= fromTs) && (!toTs || t <= toTs);
    });
    if (!msgs.length) return UI.toast(WXtra.ts('Nenhuma mensagem no período escolhido'), 'warn');

    const isGroup = /@g\.us$/.test(chatId);
    const [card, meu] = await Promise.all([WA.contactCard(chatId), WA.myCard()]);
    const rows = [];
    // Legenda com os dois lados, antes da tabela de mensagens
    const ficha = (titulo, c) => {
      rows.push([WXtra.ts('Nome'), titulo]);
      rows.push([WXtra.ts('Nome no WhatsApp'), c.pushname || '']);
      if (c.members) rows.push([WXtra.ts('Participantes'), c.members]);
      rows.push([WXtra.ts('Telefone'), c.phone ? WA.formatPhone(c.phone) : '']);
      if (c.username) rows.push([WXtra.ts('Usuário'), '@' + c.username]);
      rows.push(['ID', c.id || '']);
      rows.push([]);
    };
    ficha(card.saved || chatName || chatId, card);
    ficha(WXtra.t('csv.me'), meu);
    rows.push([WXtra.ts('Data'), WXtra.ts('Hora'), WXtra.ts('Autor'),
      WXtra.ts('Direção'), WXtra.ts('Tipo'), WXtra.ts('Mensagem')]);
    for (const m of msgs) {
      const d = new Date(m.t || 0);
      rows.push([
        d.toLocaleDateString(WXtra.locale),
        d.toLocaleTimeString(WXtra.locale, { hour: '2-digit', minute: '2-digit' }),
        m.fromMe ? WXtra.t('csv.me')
          : (isGroup ? WA.authorName(m.author) : (chatName || WA.authorName(m.author))),
        m.fromMe ? WXtra.ts('enviada') : WXtra.ts('recebida'),
        WXtra.ts(TYPE_LABELS[m.type] || m.type || 'chat'),
        // `thumb` ja separou a miniatura; sobra so o texto de verdade
        m.body || (m.thumb ? WXtra.ts('(mídia)') : '')
      ]);
    }
    const safe = String(chatName || chatId).replace(/[^\w-]/g, '_').slice(0, 40);
    await T.saveCsv(`conversa-${safe}.csv`, rows);
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

/** Mensagens apagadas em HTML, mesma leitura do relatorio. */
T.exportDeletedHtml = async function (fromTs, toTs) {
  const r = await WXtra.invoke('db:list-deleted', { limit: 10000 });
  let items = (r && r.ok ? r.data.items : []) || [];
  if (fromTs || toTs) {
    items = items.filter((m) => {
      const t = m.deletedAt || m.t || 0;
      return (!fromTs || t >= fromTs) && (!toTs || t <= toTs);
    });
  }
  if (!items.length) return UI.toast('Nada para exportar', 'warn');
  const body = `<table><thead><tr>
    <th>${esc(WXtra.ts('Apagada em'))}</th><th>${esc(WXtra.ts('Enviada em'))}</th>
    <th>${esc(WXtra.ts('Conversa'))}</th><th>${esc(WXtra.ts('Autor'))}</th>
    <th>${esc(WXtra.ts('Tipo'))}</th><th>${esc(WXtra.ts('Conteúdo'))}</th>
  </tr></thead><tbody>${items.map((m) => `<tr>
    <td>${esc(U.fmtDate(m.deletedAt))}</td><td>${esc(m.t ? U.fmtDate(m.t) : '')}</td>
    <td>${esc(m.chatName || m.chatId)}</td><td>${esc(m.authorName || m.author || '')}</td>
    <td>${esc(m.type || '')}</td><td>${esc(m.body || '')}</td></tr>`).join('')}</tbody></table>`;
  await saveDoc('mensagens-apagadas.html',
    htmlDoc(WXtra.ts('Mensagens apagadas'), WXtra.ts('{n} registros').replace('{n}', items.length), body));
};

/** Lista de contatos em HTML. */
T.exportContactsHtml = async function () {
  UI.toast(WXtra.ts('Carregando contatos…'));
  try {
    const list = await WA.exportContacts();
    const body = `<table><thead><tr>
      <th>${esc(WXtra.ts('Nome'))}</th><th>${esc(WXtra.ts('Telefone'))}</th><th>${esc(WXtra.ts('Tipo'))}</th>
    </tr></thead><tbody>${list.map((c) => `<tr>
      <td>${esc(c.name || '')}</td><td>${esc(c.phone || '')}</td>
      <td>${esc(c.isBusiness ? WXtra.ts('empresa') : WXtra.ts('pessoal'))}</td></tr>`).join('')}</tbody></table>`;
    await saveDoc('meus-contatos.html',
      htmlDoc(WXtra.ts('Meus contatos'), WXtra.ts('{n} contatos').replace('{n}', list.length), body));
  } catch (err) { UI.toast(err.message, 'err', 6000); }
};

T.openExportMenu = function () {
  let formato = 'csv';
  const picker = T.chatPicker(null);
  const from = UI.input({ type: 'date' });
  const to = UI.input({ type: 'date' });
  const fromTime = UI.input({ type: 'time', value: '00:00' });
  const toTime = UI.input({ type: 'time', value: '23:59' });

  const stamp = (dateEl, timeEl, fallbackTime) => {
    if (!dateEl.value) return 0;
    return new Date(`${dateEl.value}T${timeEl.value || fallbackTime}`).getTime() || 0;
  };
  // Atalhos de periodo: o caso comum e "hoje" ou "este mês", nao datas soltas
  const setRange = (days) => {
    const end = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (days > 1) start.setDate(start.getDate() - (days - 1));
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    from.value = iso(start);
    to.value = iso(end);
    fromTime.value = '00:00';
    toTime.value = '23:59';
  };

  const periodo = U.el('div', {}, [
    U.el('div', { class: 'wx-chips', style: { marginBottom: '8px' } }, [
      ['Hoje', 1], ['7 dias', 7], ['30 dias', 30]
    ].map(([label, days]) => U.el('button', {
      class: 'wx-chip-btn', type: 'button', onclick: () => setRange(days)
    }, [WXtra.ts(label)])).concat([
      U.el('button', {
        class: 'wx-chip-btn', type: 'button',
        onclick: () => { from.value = ''; to.value = ''; }
      }, [WXtra.ts('Tudo')])
    ])),
    // Uma linha por extremo: os quatro campos lado a lado estouravam o modal
    U.el('div', { class: 'wx-range' }, [
      U.el('label', {}, [WXtra.ts('De')]), from, fromTime,
      U.el('label', {}, [WXtra.ts('Até')]), to, toTime
    ]),
    U.el('p', { class: 'wx-muted' }, [WXtra.ts('Sem datas, exporta a conversa inteira.')])
  ]);

  UI.modal({
    title: WXtra.ts('Exportar dados'),
    width: 560,
    body: U.el('div', {}, [
      UI.field(WXtra.ts('Conversa (contato ou grupo)'), picker.el),
      periodo,
      // O formato vale para tudo que sai desta tela
      UI.field(WXtra.ts('Formato'), U.el('div', { class: 'wx-chips' }, [
        ['csv', 'CSV (planilha)'], ['html', 'HTML (para ler e imprimir)']
      ].map(([id, label]) => {
        const chip = U.el('button', {
          class: 'wx-chip-btn' + (formato === id ? ' on' : ''), type: 'button'
        }, [WXtra.ts(label)]);
        chip.onclick = () => {
          formato = id;
          chip.parentElement.querySelectorAll('.wx-chip-btn')
            .forEach((b) => b.classList.toggle('on', b === chip));
        };
        return chip;
      }))),

      U.el('div', { class: 'wx-row', style: { marginTop: '4px' } }, [
        UI.button(WXtra.ts('Exportar conversa'), () => {
          const args = [picker.chatId(), picker.name(),
            stamp(from, fromTime, '00:00'), stamp(to, toTime, '23:59')];
          return formato === 'html' ? T.exportChatHtmlRange(...args) : T.exportChatRange(...args);
        }),
        UI.button(WXtra.ts('Membros do grupo'), async () => {
          const id = picker.chatId();
          if (!id || !/@g\.us$/.test(id)) return UI.toast(WXtra.ts('Escolha um grupo acima'), 'err');
          T.exportGroupMembers(id, picker.name());
        }, 'ghost')
      ]),
      U.el('div', { class: 'wx-sep' }),
      U.el('p', { class: 'wx-muted' }, [WXtra.ts('Independem da conversa escolhida:')]),
      U.el('div', { class: 'wx-row wrap' }, [
        UI.button(WXtra.ts('Meus contatos'),
          () => (formato === 'html' ? T.exportContactsHtml() : T.exportContacts()), 'ghost'),
        UI.button(WXtra.ts('Mensagens apagadas'), () => {
          const a = stamp(from, fromTime, '00:00');
          const b = stamp(to, toTime, '23:59');
          return formato === 'html' ? T.exportDeletedHtml(a, b) : T.exportDeleted(a, b);
        }, 'ghost'),
        UI.button(WXtra.ts('Relatório completo'), () => {
          const a = stamp(from, fromTime, '00:00');
          return formato === 'html' ? T.exportReportHtml(a) : T.exportReport(a);
        }, 'ghost')
      ])
    ]),
    actions: [{ label: WXtra.ts('Fechar') }]
  });
};

T.exportDeleted = async function (fromTs, toTs) {
  const r = await WXtra.invoke('db:list-deleted', { limit: 10000 });
  let items = (r && r.ok ? r.data.items : []) || [];
  // O recorte usa a data em que a mensagem foi apagada, nao a de envio
  if (fromTs || toTs) {
    items = items.filter((m) => {
      const t = m.deletedAt || m.t || 0;
      return (!fromTs || t >= fromTs) && (!toTs || t <= toTs);
    });
  }
  if (!items.length) return UI.toast('Nada para exportar', 'warn');
  const rows = [WXtra.t('csv.deletedHeaders')];
  for (const m of items) {
    rows.push([U.fmtDate(m.deletedAt), m.t ? U.fmtDate(m.t) : '', m.chatName || m.chatId, m.authorName || m.author, m.type, m.body, m.hasMedia ? WXtra.t('csv.yes') : WXtra.t('csv.no')]);
  }
  await T.saveCsv(WXtra.t('csv.deletedFilename'), rows);
};

// =========================================================== ajuda
T.openShortcutsHelp = function () {
  const rows = [
    ['Ctrl+Shift+P', 'Abrir/fechar painel WA Xtra'],
    ['Ctrl+Shift+B', 'Envio em massa'],
    ['Ctrl+Shift+S', 'Agendar mensagem'],
    ['Ctrl+Shift+O', 'Abrir conversa por numero'],
    ['Ctrl+L', 'Bloquear app'],
    ['Ctrl+Alt+W', 'Mostrar/ocultar janela (global)'],
    ['Ctrl+Alt+B', 'Modo panico: borrar tudo (global)'],
    ['Ctrl+Alt+1..9', 'Trocar de conta (global)'],
    ['Ctrl +/-/0', 'Zoom'],
    ['/atalho', 'Resposta rapida na caixa de texto']
  ];
  UI.modal({
    title: 'Atalhos de teclado',
    body: U.el('div', {}, rows.map(([k, d]) => U.el('div', { class: 'wx-row', style: { padding: '6px 0', borderBottom: '1px solid var(--wx-border)' } }, [
      U.el('code', { style: { minWidth: '130px', color: 'var(--wx-accent)', fontSize: '12px' } }, [k]),
      U.el('span', { style: { fontSize: '13px' } }, [d])
    ]))),
    actions: [{ label: 'Fechar' }]
  });
};
