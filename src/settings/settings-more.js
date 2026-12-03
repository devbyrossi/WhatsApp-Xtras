/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
// ---------------------------------------------------------------------------
// Secoes avancadas: respostas rapidas, auto resposta, envio em massa,
// agendados, etiquetas e sobre. Usa os helpers definidos em settings.js.
// ---------------------------------------------------------------------------

// =========================================================== RESPOSTAS RAPIDAS
SECTIONS.push({
  id: 'respostas', icon: svg(ICONS.bolt), label: 'Respostas rapidas',
  render() {
    const box = el('div', {}, [].concat(
      header('Respostas rapidas', 'Digite o gatilho na caixa de mensagem para inserir o texto.'),
      group('Configuracao', [
        toggle('quickRepliesEnabled', 'Ativar respostas rapidas'),
        (() => {
          const i = el('input', { type: 'text', value: S.settings.quickReplyTrigger || '/', maxlength: '2', style: { minWidth: '60px' } });
          i.addEventListener('change', () => save({ quickReplyTrigger: i.value || '/' }));
          return row('Caractere de gatilho', 'Padrao: /', i);
        })()
      ])
    ));

    box.appendChild(el('div', { class: 'row', style: { borderBottom: '0', padding: '4px 0 12px' } }, [
      el('div', { class: 'label' }, [el('span', {}, ['Suas respostas'])]),
      el('div', { class: 'ctl' }, [el('button', { class: 'btn sm', onclick: () => editQuickReply(null) }, ['+ Nova'])])
    ]));

    if (!S.quickReplies.length) {
      box.appendChild(el('div', { class: 'empty' }, ['Nenhuma resposta rapida cadastrada.']));
    }
    for (const q of S.quickReplies) {
      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('code', {}, [(S.settings.quickReplyTrigger || '/') + q.shortcut]),
          el('span', {}, [q.title || '']),
          el('div', { class: 'acts' }, [
            el('button', { class: 'btn ghost sm', onclick: () => editQuickReply(q) }, ['Editar']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                const r = await window.api.invoke('qr:remove', q.id);
                if (r.ok) { S.quickReplies = r.data; render(); }
              }
            }, ['Excluir'])
          ])
        ]),
        el('p', {}, [q.text])
      ]));
    }

    box.appendChild(el('div', { class: 'hint' }, [
      'Variaveis disponiveis: {{nome}} {{primeironome}} {{telefone}} {{saudacao}} {{data}} {{hora}}'
    ]));
    return box;
  }
});

function editQuickReply(item) {
  const sc = el('input', { type: 'text', value: item ? item.shortcut : '', placeholder: 'atalho' });
  const ti = el('input', { type: 'text', value: item ? item.title : '', placeholder: 'titulo' });
  const tx = el('textarea', { placeholder: 'Texto da resposta...' });
  tx.value = item ? item.text : '';

  modal(item ? 'Editar resposta' : 'Nova resposta rapida', el('div', {}, [
    row('Atalho', 'Sem espacos', sc),
    row('Titulo', null, ti),
    el('div', { class: 'row stack' }, [
      el('div', { class: 'label' }, [el('span', {}, ['Texto'])]),
      el('div', { class: 'ctl' }, [tx])
    ])
  ]), async (close) => {
    if (!sc.value.trim() || !tx.value.trim()) return toast('Preencha atalho e texto', 'err');
    const r = await window.api.invoke('qr:save', {
      id: item ? item.id : undefined,
      shortcut: sc.value.trim().replace(/\s+/g, ''),
      title: ti.value.trim(),
      text: tx.value
    });
    if (r.ok) { S.quickReplies = r.data; close(); render(); toast('Salvo'); }
  });
}

// =========================================================== AUTO RESPOSTA
SECTIONS.push({
  id: 'autoreply', icon: svg(ICONS.sparkles), label: 'Auto resposta',
  render() {
    const box = el('div', {}, [].concat(
      header('Auto resposta / Chatbot', 'Responde automaticamente com base em palavras-chave.'),
      el('div', { class: 'warn' }, ['Use com responsabilidade. Respostas automaticas em excesso podem ser interpretadas como spam pelo WhatsApp.']),
      group('Configuracao', [
        toggle('autoReplyEnabled', 'Ativar auto resposta'),
        toggle('autoReplyOnlyWhenAway', 'Somente quando a janela estiver sem foco', 'Simula "estou ausente"'),
        toggle('autoReplyGroups', 'Responder tambem em grupos'),
        number('autoReplyCooldownMin', 'Nao repetir para o mesmo contato por (min)', null, { min: '1', max: '1440' })
      ])
    ));

    box.appendChild(el('div', { class: 'row', style: { borderBottom: '0', padding: '4px 0 12px' } }, [
      el('div', { class: 'label' }, [el('span', {}, ['Regras'])]),
      el('div', { class: 'ctl' }, [el('button', { class: 'btn sm', onclick: () => editRule(null) }, ['+ Nova regra'])])
    ]));

    const rules = S.settings.autoReplyRules || [];
    if (!rules.length) box.appendChild(el('div', { class: 'empty' }, ['Nenhuma regra criada. A primeira regra que casar sera usada.']));

    rules.forEach((r, idx) => {
      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', {}, [r.enabled ? '🟢' : '⚪']),
          el('span', {}, [r.name || 'Regra ' + (idx + 1)]),
          el('div', { class: 'acts' }, [
            el('button', { class: 'btn ghost sm', onclick: () => editRule(idx) }, ['Editar']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                const list = (S.settings.autoReplyRules || []).slice();
                list.splice(idx, 1);
                await save({ autoReplyRules: list });
                render();
              }
            }, ['Excluir'])
          ])
        ]),
        el('div', {}, [
          el('span', { class: 'chip' }, [r.match === 'any' ? 'qualquer mensagem' : r.match === 'exact' ? 'texto exato' : 'contem']),
          r.keywords ? el('span', { class: 'chip' }, [r.keywords]) : null
        ]),
        el('p', { style: { marginTop: '6px' } }, [r.reply])
      ]));
    });
    return box;
  }
});

function editRule(idx) {
  const list = (S.settings.autoReplyRules || []).slice();
  const r = idx == null ? { enabled: true, name: '', match: 'contains', keywords: '', reply: '' } : Object.assign({}, list[idx]);

  const name = el('input', { type: 'text', value: r.name, placeholder: 'Ex: Fora do horario' });
  const match = el('select', {}, [
    el('option', { value: 'contains' }, ['Contem palavra-chave']),
    el('option', { value: 'exact' }, ['Texto exato']),
    el('option', { value: 'any' }, ['Qualquer mensagem'])
  ]);
  match.value = r.match;
  const kw = el('input', { type: 'text', value: r.keywords, placeholder: 'preco, orcamento, valor' });
  const reply = el('textarea', { placeholder: '{{saudacao}}! Recebemos sua mensagem...' });
  reply.value = r.reply;
  const enabled = el('div', { class: 'sw' + (r.enabled ? ' on' : '') });
  enabled.addEventListener('click', () => enabled.classList.toggle('on'));

  modal(idx == null ? 'Nova regra' : 'Editar regra', el('div', {}, [
    row('Ativa', null, enabled),
    row('Nome', null, name),
    row('Condicao', null, match),
    row('Palavras-chave', 'Separadas por virgula', kw),
    el('div', { class: 'row stack' }, [
      el('div', { class: 'label' }, [el('span', {}, ['Resposta'])]),
      el('div', { class: 'ctl' }, [reply])
    ])
  ]), async (close) => {
    if (!reply.value.trim()) return toast('Escreva a resposta', 'err');
    const item = {
      enabled: enabled.classList.contains('on'),
      name: name.value.trim(),
      match: match.value,
      keywords: kw.value.trim(),
      reply: reply.value
    };
    if (idx == null) list.push(item); else list[idx] = item;
    await save({ autoReplyRules: list });
    close(); render(); toast('Regra salva');
  });
}

// =========================================================== ENVIO EM MASSA
SECTIONS.push({
  id: 'massa', icon: svg(ICONS.megaphone), label: 'Envio em massa',
  render: () => el('div', {}, [].concat(
    header('Envio em massa', 'Limites de velocidade para reduzir o risco de bloqueio.'),
    el('div', { class: 'warn' }, [
      'O WhatsApp pode banir contas que enviam muitas mensagens nao solicitadas. ',
      'Envie apenas para quem autorizou, use intervalos altos e listas pequenas.'
    ]),
    group('Ritmo de envio', [
      number('bulkMinDelayMs', 'Intervalo minimo entre mensagens (ms)', 'Recomendado: 4000 ou mais', { min: '1000', step: '500' }),
      number('bulkMaxDelayMs', 'Intervalo maximo entre mensagens (ms)', 'O app sorteia um valor entre min e max', { min: '1500', step: '500' }),
      number('bulkPauseEvery', 'Pausar a cada N mensagens', '0 desativa a pausa', { min: '0' }),
      number('bulkPauseSeconds', 'Duracao da pausa (segundos)', null, { min: '0' })
    ]),
    group('Seguranca', [
      toggle('confirmBeforeSendBulk', 'Pedir confirmacao antes de disparar')
    ]),
    group('Como usar', [
      el('div', { class: 'row stack' }, [
        el('div', { class: 'label' }, [
          el('small', { html: '1. Abra o painel WA Xtra na janela do WhatsApp (<code>Ctrl+Shift+P</code>) ou pressione <code>Ctrl+Shift+B</code>.<br>2. Cole a lista ou importe um CSV com colunas <code>telefone,nome</code>.<br>3. Escreva a mensagem usando variaveis como <code>{{primeironome}}</code>.<br>4. Acompanhe o progresso na aba "Massa".' })
        ])
      ])
    ])
  ))
});

// =========================================================== AGENDADOS
SECTIONS.push({
  id: 'agendados', icon: svg(ICONS.clock), label: 'Agendados',
  render() {
    const box = el('div', {}, [].concat(
      header('Mensagens agendadas', 'O aplicativo precisa estar aberto e conectado no horario do envio.'),
      group('Configuracao', [
        toggle('schedulerEnabled', 'Ativar agendador'),
        toggle('schedulerNotify', 'Avisar quando um agendamento for enviado'),
        number('schedulerGraceHours', 'Tolerancia de atraso (horas)', 'Agendamento vencido ha mais tempo que isso vira "perdido" em vez de disparar sozinho', { min: '0', max: '720' })
      ])
    ));

    const jobs = (S.scheduled || []).slice().sort((a, b) => a.runAt - b.runAt);
    if (!jobs.length) {
      box.appendChild(el('div', { class: 'empty' }, ['Nenhuma mensagem agendada. Use Ctrl+Shift+S na janela do WhatsApp.']));
      return box;
    }

    const statusMap = {
      pending: '⏳ Pendente', sending: '📤 Enviando', done: '✅ Enviado',
      failed: '❌ Falhou', missed: '⚠ Perdido'
    };
    for (const j of jobs) {
      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', {}, [j.chatName || j.chatId]),
          el('div', { class: 'acts' }, [
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                await window.api.invoke('sched:run-now', j.id);
                toast('Enviando agora...');
                setTimeout(reloadJobs, 2500);
              }
            }, ['Enviar agora']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                await window.api.invoke('sched:remove', j.id);
                await reloadJobs();
              }
            }, ['Excluir'])
          ])
        ]),
        el('p', {}, [j.text || '(somente anexo)']),
        el('div', { style: { marginTop: '7px' } }, [
          el('span', { class: 'chip' }, [new Date(j.runAt).toLocaleString(window.api.i18n.locale)]),
          el('span', { class: 'chip' }, [statusMap[j.status] || j.status]),
          j.media ? el('span', { class: 'chip' }, ['📎 anexo']) : null,
          j.repeat && j.repeat !== 'none' ? el('span', { class: 'chip' }, ['🔁 ' + j.repeat]) : null,
          j.attempts > 1 ? el('span', { class: 'chip' }, [tr('dynamic.attempts', { count: j.attempts })]) : null,
          j.sentAt ? el('span', { class: 'chip' }, [ts('enviado ') + new Date(j.sentAt).toLocaleString(window.api.i18n.locale)]) : null,
          j.lastError ? el('span', { class: 'chip', style: { color: 'var(--danger)' } }, [j.lastError]) : null
        ])
      ]));
    }
    return box;
  }
});

async function reloadJobs() {
  const r = await window.api.invoke('sched:list');
  if (r.ok) { S.scheduled = r.data; render(); }
}

// =========================================================== ETIQUETAS
SECTIONS.push({
  id: 'etiquetas', icon: svg(ICONS.tag), label: 'Etiquetas',
  render() {
    const box = el('div', {}, [].concat(
      header('Etiquetas', 'Organize conversas com marcadores coloridos (armazenados localmente).')
    ));

    const name = el('input', { type: 'text', placeholder: 'Nome da etiqueta' });
    const col = el('input', { type: 'color', value: '#25D366' });
    box.appendChild(group('Nova etiqueta', [
      row('Criar', null, [name, col, el('button', {
        class: 'btn sm', onclick: async () => {
          if (!name.value.trim()) return;
          const r = await window.api.invoke('labels:save', { name: name.value.trim(), color: col.value });
          if (r.ok) { S.labels = r.data; render(); toast('Etiqueta criada'); }
        }
      }, ['Criar'])])
    ]));

    if (!S.labels.length) box.appendChild(el('div', { class: 'empty' }, ['Nenhuma etiqueta criada.']));
    for (const l of S.labels) {
      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', { class: 'chip', style: { background: l.color, color: '#04140b' } }, [l.name]),
          el('div', { class: 'acts' }, [
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                const r = await window.api.invoke('labels:remove', l.id);
                if (r.ok) { S.labels = S.labels.filter((x) => x.id !== l.id); render(); }
              }
            }, ['Excluir'])
          ])
        ])
      ]));
    }
    box.appendChild(el('div', { class: 'hint' }, ['Atribua etiquetas pelo botao 🏷 no cabecalho da conversa.']));
    return box;
  }
});

// =========================================================== CONTAS
SECTIONS.push({
  id: 'contas', icon: svg(ICONS.users), label: 'Contas',
  render() {
    const box = el('div', {}, [].concat(
      header('Contas', 'Varios numeros conectados ao mesmo tempo, cada um em sessao isolada.')
    ));

    box.appendChild(el('div', { class: 'row', style: { borderBottom: '0', padding: '4px 0 12px' } }, [
      el('div', { class: 'label' }, [
        el('span', {}, ['Suas contas']),
        el('small', {}, ['Com duas ou mais, um seletor aparece na barra do WhatsApp. Atalho: Ctrl+Alt+1..9'])
      ]),
      el('div', { class: 'ctl' }, [
        el('button', {
          class: 'btn sm', onclick: async () => {
            const r = await window.api.invoke('accounts:add');
            if (r.ok) { S.accounts.push(r.data); render(); toast('Leia o QR code na janela do WhatsApp'); }
            else toast(r.error, 'err');
          }
        }, ['+ Adicionar conta'])
      ])
    ]));

    for (const a of (S.accounts || [])) {
      const nameIn = el('input', { type: 'text', value: a.name });
      nameIn.addEventListener('change', async () => {
        await window.api.invoke('accounts:update', { id: a.id, patch: { name: nameIn.value } });
        a.name = nameIn.value;
        toast('Renomeado');
      });
      const colorIn = el('input', { type: 'color', value: a.color || '#25D366' });
      colorIn.addEventListener('change', async () => {
        await window.api.invoke('accounts:update', { id: a.id, patch: { color: colorIn.value } });
      });

      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', {}, [a.name]),
          a.badge ? el('span', { class: 'chip' }, [tr('dynamic.unread', { count: a.badge })]) : null,
          el('div', { class: 'acts' }, [
            el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('accounts:switch', a.id) }, ['Abrir']),
            el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('accounts:reload', a.id) }, ['Recarregar']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                if (!confirm(ts('Sair da conta "{name}"? Sera necessario ler o QR code de novo.', { name: a.name }))) return;
                await window.api.invoke('accounts:logout', a.id);
                toast('Sessao encerrada');
              }
            }, ['Desconectar']),
            el('button', {
              class: 'btn danger sm', onclick: async () => {
                if (!confirm(ts('Remover "{name}" e apagar seus dados locais?', { name: a.name }))) return;
                const r = await window.api.invoke('accounts:remove', a.id);
                if (r.ok) { S.accounts = r.data; render(); } else toast(r.error, 'err');
              }
            }, ['Remover'])
          ])
        ]),
        el('div', { class: 'row', style: { paddingBottom: '0', borderBottom: '0' } }, [
          el('div', { class: 'label' }, [el('small', {}, ['Nome e cor'])]),
          el('div', { class: 'ctl' }, [nameIn, colorIn])
        ])
      ]));
    }
    return box;
  }
});

// =========================================================== SONS
SECTIONS.push({
  id: 'sons', icon: svg(ICONS.speakerWave), label: 'Sons',
  render() {
    const box = el('div', {}, [].concat(
      header('Sons de notificacao', 'Um som padrao para tudo e, se quiser, um som proprio por contato.')
    ));

    const picker = (key, label, desc) => {
      const sel = el('select');
      for (const s of (S.sounds || [])) {
        const o = el('option', { value: s.id }, [s.label]);
        if (s.id === S.settings[key]) o.selected = true;
        sel.appendChild(o);
      }
      // Referencia antiga por caminho (antes da importacao): segue selecionavel
      const cur = S.settings[key];
      if (cur && !(S.sounds || []).some((s) => s.id === cur)) {
        const o = el('option', { value: cur }, ['Arquivo: ' + String(cur).split(/[\\/]/).pop()]);
        o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => save({ [key]: sel.value }));

      return row(label, desc, [
        sel,
        el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('sound:preview', sel.value) }, ['▶']),
        el('button', {
          class: 'btn ghost sm', onclick: async () => {
            const r = await window.api.invoke('sound:pick');
            if (!r.ok) return toast(r.error || 'Falha ao importar', 'err');
            if (!r.data) return; // cancelado
            const l = await window.api.invoke('sound:list');
            if (l.ok) S.sounds = l.data;
            await save({ [key]: r.data.id });
            render();
            toast('Som importado para a biblioteca do app');
          }
        }, ['Importar...'])
      ]);
    };

    box.appendChild(group('Padrao', [
      toggle('notificationSound', 'Tocar som nas notificacoes'),
      picker('soundFile', 'Som padrao', 'Usado em todas as conversas sem som proprio'),
      picker('keywordSound', 'Som de palavra-chave', 'Toca mesmo com o app silenciado'),
      range('notificationVolume', 'Volume', null, 0, 1, 0.05, (v) => Math.round(v * 100) + '%')
    ]));

    // ----- biblioteca de sons importados
    const mine = (S.sounds || []).filter((s) => !s.builtin);
    const useOf = (id) => (S.soundUsage || {})[id] || null;
    const unused = mine.filter((s) => !useOf(s.id));

    box.appendChild(el('div', { class: 'row', style: { borderBottom: '0', padding: '4px 0 12px' } }, [
      el('div', { class: 'label' }, [
        el('span', {}, ['Meus sons']),
        el('small', {}, ['Copias guardadas junto das configuracoes: apagar o arquivo original nao afeta'])
      ]),
      el('div', { class: 'ctl' }, [
        unused.length ? el('button', {
          class: 'btn ghost sm', onclick: async () => {
            if (!confirm(ts('Apagar {count} som(ns) que nenhuma conversa usa?', { count: unused.length }))) return;
            const r = await window.api.invoke('sound:prune');
            if (!r.ok) return toast(r.error || 'Falha na limpeza', 'err');
            await load();
            render();
            toast(tr('dynamic.soundsDeleted', { count: (r.data || []).length }));
          }
        }, [`Limpar nao usados (${unused.length})`]) : null,
        el('button', {
          class: 'btn ghost sm', onclick: () => window.api.invoke('sound:open-folder')
        }, ['Abrir pasta'])
      ])
    ]));

    if (!mine.length) {
      box.appendChild(el('div', { class: 'empty' }, ['Nenhum som importado. Use "Importar..." acima.']));
    }
    for (const s of mine) {
      const u = useOf(s.id);
      const where = [];
      if (u && u.isDefault) where.push('som padrao');
      if (u && u.isKeyword) where.push('palavras-chave');
      if (u && u.chats) where.push(tr('dynamic.conversations', { count: u.chats }));

      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', {}, [s.label]),
          el('div', { class: 'acts' }, [
            el('button', {
              class: 'btn ghost sm', onclick: () => window.api.invoke('sound:preview', s.id)
            }, ['▶']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                if (!confirm(ts('Apagar o som "{name}"? Contatos que o usavam voltam ao som padrao.', { name: s.label }))) return;
                const r = await window.api.invoke('sound:remove', s.id);
                if (!r.ok) return toast(r.error || 'Falha ao apagar', 'err');
                await load();
                render();
                toast('Som apagado');
              }
            }, ['Apagar'])
          ])
        ]),
        el('p', {}, [where.length ? 'Em uso: ' + where.join(', ') : 'Nao usado por nenhuma conversa'])
      ]));
    }

    // ----- sons por contato
    box.appendChild(el('div', { class: 'row', style: { borderBottom: '0', padding: '4px 0 12px' } }, [
      el('div', { class: 'label' }, [
        el('span', {}, ['Sons por contato']),
        el('small', {}, ['Defina pelo icone 🔔 no cabecalho da conversa, dentro do WhatsApp'])
      ])
    ]));

    const entries = Object.entries(S.contactSounds || {});
    if (!entries.length) {
      box.appendChild(el('div', { class: 'empty' }, ['Nenhum contato com som proprio ainda.']));
    }
    for (const [chatId, value] of entries) {
      // soundLabel resolve tanto embutidos quanto importados; so o formato
      // antigo (caminho absoluto) cai no nome do arquivo.
      const known = (S.sounds || []).some((s) => s.id === value);
      const nice = value === 'none' ? '🔕 Silenciado'
        : known ? soundLabel(value)
          : 'Arquivo: ' + String(value).split(/[\\/]/).pop();
      box.appendChild(el('div', { class: 'card' }, [
        el('h4', {}, [
          el('span', {}, [String(chatId).split('@')[0]]),
          el('div', { class: 'acts' }, [
            value === 'none' ? null : el('button', {
              class: 'btn ghost sm', onclick: () => window.api.invoke('sound:preview', value)
            }, ['▶']),
            el('button', {
              class: 'btn ghost sm', onclick: async () => {
                await window.api.invoke('sound:set-contact', { chatId, value: 'inherit' });
                delete S.contactSounds[chatId];
                render();
              }
            }, ['Remover'])
          ])
        ]),
        el('p', {}, [nice])
      ]));
    }
    return box;
  }
});

function soundLabel(id) {
  const s = (S.sounds || []).find((x) => x.id === id);
  return s ? s.label : id;
}

// =========================================================== HISTORICO
SECTIONS.push({
  id: 'historico', icon: svg(ICONS.archiveBox), label: 'Historico',
  render() {
    const box = el('div', {}, [].concat(
      header('Historico de mensagens', 'O que permite recuperar o conteudo de mensagens apagadas.'),
      el('div', { class: 'warn' }, [
        'O WA X so consegue recuperar o que chegou enquanto o app estava aberto. ',
        'A midia e baixada no momento em que a mensagem chega — depois de apagada, o download nao e mais possivel.'
      ]),
      group('Captura', [
        toggle('storeMessages', 'Guardar mensagens recebidas', 'Necessario para o anti-revoke funcionar'),
        toggle('storeMedia', 'Guardar tambem fotos, videos e audios', 'Ocupa espaco em disco'),
        number('mediaMaxMB', 'Tamanho maximo por midia (MB)', 'Arquivos maiores sao ignorados', { min: '1', max: '100' }),
        toggle('antiRevoke', 'Avisar quando uma mensagem for apagada')
      ]),
      group('Retencao', [
        number('keepRecentDays', 'Manter cache de mensagens por (dias)', 'Usado so para recuperar apagadas', { min: '1', max: '90' }),
        number('keepDeletedDays', 'Apagar mensagens recuperadas depois de (dias)', 'Use 0 para guardar ate limpar manualmente', { min: '0', max: '3650' })
      ])
    ));

    const statsBox = el('div', { class: 'card' }, [el('p', {}, ['Carregando...'])]);
    box.appendChild(statsBox);
    window.api.invoke('db:stats').then((r) => {
      if (!r.ok) return;
      const d = r.data;
      statsBox.innerHTML = '';
      statsBox.appendChild(el('h4', {}, ['Uso atual']));
      statsBox.appendChild(el('div', {}, [
        el('span', { class: 'chip' }, [tr('dynamic.cached', { count: d.cached })]),
        el('span', { class: 'chip' }, [tr('dynamic.deleted', { count: d.deleted })]),
        el('span', { class: 'chip' }, [tr('dynamic.media', { count: d.mediaCount })]),
        el('span', { class: 'chip' }, [(d.bytes / 1048576).toFixed(1) + ' MB'])
      ]));
    });

    box.appendChild(group('Dados', [
      row('Abrir pasta do historico', 'Arquivos NDJSON e midias', [
        el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('shell:open-path', '') }, ['Abrir'])
      ]),
      row('Apagar todo o historico', 'Remove mensagens guardadas e midias baixadas', [
        el('button', {
          class: 'btn danger sm', onclick: async () => {
            if (!confirm(ts('Apagar todo o historico local de mensagens e midias?'))) return;
            await window.api.invoke('db:clear');
            render();
            toast('Historico apagado');
          }
        }, ['Apagar'])
      ])
    ]));

    box.appendChild(el('div', { class: 'hint' }, [
      'Veja as mensagens apagadas pelo icone 🗑 na barra do WhatsApp ou no painel WA Xtra (aba "Apagadas").'
    ]));
    return box;
  }
});

// =========================================================== SOBRE
SECTIONS.push({
  id: 'sobre', icon: svg(ICONS.infoCircle), label: 'Sobre',
  render: () => el('div', {}, [].concat(
    header('Sobre o WhatsApp Xtra', 'Cliente desktop nao oficial para Windows e Linux.'),
    group('Atalhos', [
      el('div', { class: 'row stack' }, [
        el('div', { class: 'label' }, [
          ['Ctrl+Shift+P', 'Painel WA Xtra'],
          ['Ctrl+Shift+B', 'Envio em massa'],
          ['Ctrl+Shift+S', 'Agendar mensagem'],
          ['Ctrl+Shift+O', 'Abrir conversa por numero'],
          ['Ctrl+Shift+N', 'Nova conta'],
          ['Ctrl+L', 'Bloquear app'],
          ['Ctrl+Alt+W', 'Mostrar/ocultar janela (global)'],
          ['Ctrl+Alt+B', 'Modo panico: borrar tudo (global)'],
          ['Ctrl+Alt+1..9', 'Trocar de conta (global)'],
          ['Ctrl + / - / 0', 'Zoom']
        ].map(([keys, label]) => el('small', {}, [el('code', {}, [keys]), ' ' + ts(label)])))
      ])
    ]),
    group('Avisos', [
      el('div', { class: 'row stack' }, [
        el('div', {
          class: 'label'
        }, [
          el('small', {}, ['Este projeto nao e afiliado ao WhatsApp ou a Meta. Ele apenas carrega o web.whatsapp.com em uma janela propria e adiciona recursos locais. Automacoes (envio em massa, auto resposta) podem violar os Termos de Servico do WhatsApp e resultar em banimento da conta. Use por sua conta e risco.'])
        ])
      ])
    ]),
    group('Dados locais', [
      row('Pasta de configuracao', 'Onde ficam as sessoes e preferencias', [
        el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('shell:open-path', '') }, ['Abrir'])
      ])
    ]),
    group('Autor', [
      el('div', { class: 'row' }, [
        el('div', { class: 'label' }, [
          el('span', {}, ['Vinicius Rossi']),
          el('small', {}, ['Desenvolvedor do WhatsApp Xtra'])
        ]),
        el('button', {
          class: 'btn ghost sm',
          onclick: () => window.api.invoke('shell:open-external', 'https://github.com/devbyrossi')
        }, ['github.com/devbyrossi'])
      ])
    ])
  ))
});

// =========================================================== modal helper
function modal(title, body, onSave) {
  const overlay = el('div', {
    style: {
      position: 'fixed', inset: '0', background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(3px)',
      display: 'grid', placeItems: 'center', zIndex: '60'
    }
  });
  const close = () => overlay.remove();
  const card = el('div', {
    style: {
      background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '14px',
      width: '540px', maxWidth: '92vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column',
      boxShadow: '0 20px 60px rgba(0,0,0,.55)'
    }
  }, [
    el('div', { style: { padding: '15px 18px', borderBottom: '1px solid var(--border)', fontSize: '15px', fontWeight: '600' } }, [title]),
    el('div', { style: { padding: '6px 18px', overflowY: 'auto', flex: '1' } }, [body]),
    el('div', { style: { padding: '12px 18px', borderTop: '1px solid var(--border)', display: 'flex', gap: '8px', justifyContent: 'flex-end' } }, [
      el('button', { class: 'btn ghost', onclick: close }, ['Cancelar']),
      el('button', { class: 'btn', onclick: () => onSave(close) }, ['Salvar'])
    ])
  ]);
  overlay.appendChild(card);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  document.body.appendChild(overlay);
  const first = card.querySelector('input,textarea,select');
  if (first) setTimeout(() => first.focus(), 50);
}
