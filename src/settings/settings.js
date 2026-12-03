/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
// ---------------------------------------------------------------------------
// Janela de preferencias. Renderizacao declarativa a partir de SECTIONS.
// ---------------------------------------------------------------------------
const S = { settings: {}, quickReplies: [], labels: [], scheduled: [], meta: {} };
const tr = (key, variables) => window.api.i18n.t(key, variables);
const ts = (value, variables) => window.api.i18n.source(value, variables);
document.documentElement.lang = window.api.i18n.locale;
document.documentElement.dir = window.api.i18n.direction;
document.title = tr('window.preferencesTitle');
const SECTIONS = [];
let current = 'geral';

const el = (tag, attrs, kids) => {
  const n = document.createElement(tag);
  if (attrs) for (const k of Object.keys(attrs)) {
    const v = attrs[k];
    if (v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = ts(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, (k === 'title' || k === 'placeholder' || k === 'aria-label') ? ts(v) : v);
  }
  for (const c of [].concat(kids || [])) {
    if (c == null || c === false) continue;
    n.appendChild(typeof c === 'object' ? c : document.createTextNode(ts(String(c))));
  }
  return n;
};

function toast(msg, kind) {
  const t = el('div', { class: 'toast' + (kind ? ' ' + kind : '') }, [ts(msg)]);
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .2s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 200); }, 3000);
}

async function save(patch) {
  if ('spellcheckLanguagesText' in patch) {
    patch.spellcheckLanguages = String(patch.spellcheckLanguagesText).split(',').map((s) => s.trim()).filter(Boolean);
  }
  Object.assign(S.settings, patch);
  const r = await window.api.invoke('app:set-settings', patch);
  if (!r.ok) toast(r.error || 'Falha ao salvar', 'err');
  return r;
}

async function offerLanguageRestart() {
  if (confirm(tr('language.restartPrompt'))) {
    await window.api.invoke('app:relaunch');
  } else {
    toast(tr('language.restartLater'));
  }
}

// --------------------------------------------------------------- controles
function row(label, desc, ctl, stack) {
  return el('div', { class: 'row' + (stack ? ' stack' : '') }, [
    el('div', { class: 'label' }, [el('span', {}, [label]), desc ? el('small', {}, [desc]) : null]),
    el('div', { class: 'ctl' }, [].concat(ctl))
  ]);
}

function toggle(key, label, desc, onAfter) {
  const sw = el('div', { class: 'sw' + (S.settings[key] ? ' on' : '') });
  sw.addEventListener('click', async () => {
    const on = !sw.classList.contains('on');
    sw.classList.toggle('on', on);
    await save({ [key]: on });
    if (onAfter) onAfter(on);
  });
  return row(label, desc, sw);
}

function text(key, label, desc, attrs) {
  const i = el('input', Object.assign({ type: 'text', value: S.settings[key] || '' }, attrs || {}));
  i.addEventListener('change', () => save({ [key]: i.value }));
  return row(label, desc, i);
}

function number(key, label, desc, attrs) {
  const i = el('input', Object.assign({ type: 'number', value: S.settings[key] }, attrs || {}));
  i.addEventListener('change', () => save({ [key]: Number(i.value) }));
  return row(label, desc, i);
}

function select(key, label, desc, options, onAfter) {
  const s = el('select');
  for (const o of options) {
    const opt = el('option', { value: o.value }, [o.label]);
    if (String(o.value) === String(S.settings[key])) opt.selected = true;
    s.appendChild(opt);
  }
  s.addEventListener('change', async () => {
    const result = await save({ [key]: s.value });
    if (result && result.ok && onAfter) onAfter(s.value);
  });
  return row(label, desc, s);
}

function color(key, label, desc) {
  const i = el('input', { type: 'color', value: S.settings[key] || '#25D366' });
  i.addEventListener('change', () => save({ [key]: i.value }));
  const reset = el('button', { class: 'btn ghost sm', onclick: () => { i.value = '#25D366'; save({ [key]: '#25D366' }); } }, ['Padrao']);
  return row(label, desc, [i, reset]);
}

function range(key, label, desc, min, max, step, fmt) {
  const out = el('span', { style: { minWidth: '46px', textAlign: 'right', color: 'var(--fg2)', fontSize: '12px' } },
    [fmt ? fmt(S.settings[key]) : String(S.settings[key])]);
  const i = el('input', { type: 'range', min, max, step, value: S.settings[key] });
  i.addEventListener('input', () => { out.textContent = fmt ? fmt(i.value) : i.value; });
  i.addEventListener('change', () => save({ [key]: Number(i.value) }));
  return row(label, desc, [i, out]);
}

function group(title, kids) {
  return el('div', { class: 'group' }, [title ? el('h3', {}, [title]) : null].concat(kids));
}

function header(title, sub) {
  return [el('h2', {}, [title]), sub ? el('div', { class: 'sub' }, [sub]) : null];
}

// --------------------------------------------------------------- icones (heroicons, outline)
const ICONS = {
  cog: '<path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  paintBrush: '<path d="M9.53 16.122a3 3 0 0 0-5.78 1.128 2.25 2.25 0 0 1-2.4 2.245 4.5 4.5 0 0 0 8.4-2.245c0-.399-.078-.78-.22-1.128Zm0 0a15.998 15.998 0 0 0 3.388-1.62m-5.043-.025a15.994 15.994 0 0 1 1.622-3.395m3.42 3.42a15.995 15.995 0 0 0 4.764-4.648l3.876-5.814a1.151 1.151 0 0 0-1.597-1.597L14.146 6.32a15.996 15.996 0 0 0-4.649 4.763m3.42 3.42a6.776 6.776 0 0 0-3.42-3.42" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  shieldCheck: '<path d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.286Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  bell: '<path d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  bolt: '<path d="M3.75 13.5 10.5 3v6.75h9L10.5 21v-6.75h-9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkles: '<path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  megaphone: '<path d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 0 1-1.44-4.282m3.102.069a18.03 18.03 0 0 1-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 0 1 8.835 2.535M10.34 6.66a23.847 23.847 0 0 0 8.835-2.535m0 0A23.74 23.74 0 0 0 18.795 3m.38 1.125a23.91 23.91 0 0 1 1.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 0 0 1.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 0 1 0 3.46" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  tag: '<path d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z M6 6h.008v.008H6V6Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  users: '<path d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.906M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  speakerWave: '<path d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  archiveBox: '<path d="M20.25 7.5l-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  infoCircle: '<path d="M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
};
function svg(pathHtml, size) {
  return `<svg viewBox="0 0 24 24" width="${size || 18}" height="${size || 18}" aria-hidden="true">${pathHtml}</svg>`;
}

// =========================================================== GERAL
SECTIONS.push({
  id: 'geral', icon: svg(ICONS.cog), label: 'Geral',
  render: () => el('div', {}, [].concat(
    header('Geral', 'Comportamento do aplicativo no seu sistema.'),
    group(tr('language.section'), [
      select('language', tr('language.label'), tr('language.description'), [
        {
          value: 'system',
          label: tr('language.systemOption', { language: (S.meta.i18n && S.meta.i18n.systemName) || tr('common.system') })
        },
        ...((S.meta.i18n && S.meta.i18n.available) || []).map((item) => ({
          value: item.locale,
          label: item.name
        }))
      ], offerLanguageRestart)
    ]),
    group('Inicializacao', [
      toggle('autoLaunch', 'Iniciar com o sistema', 'Windows: registro de inicializacao. Linux: ~/.config/autostart'),
      toggle('startMinimized', 'Iniciar minimizado na bandeja')
    ]),
    group('Janela', [
      toggle('closeToTray', 'Fechar envia para a bandeja', 'Em vez de encerrar o app'),
      toggle('minimizeToTray', 'Minimizar envia para a bandeja'),
      toggle('alwaysOnTop', 'Manter sempre visivel'),
      range('zoomFactor', 'Zoom da interface', null, 0.5, 2.5, 0.05, (v) => Math.round(v * 100) + '%')
    ]),
    group('Sistema', [
      toggle('disableWaJs', 'Desativar modulo wa-js', 'Ligue se as mensagens pararem de ser enviadas. Desativa envio em massa, agendamento e mensagens apagadas. Requer reiniciar.'),
      toggle('hardwareAcceleration', 'Aceleracao por hardware', 'Desligue se houver travamentos de video. Requer reiniciar.'),
      toggle('spellcheck', 'Corretor ortografico'),
      text('spellcheckLanguagesText', 'Idiomas do corretor', 'Separe por virgula. Ex: pt-BR,en-US', { placeholder: 'pt-BR,en-US' })
    ]),
    group('Links externos', [
      select('externalBrowser', 'Abrir links em', 'Links de mensagens nunca abrem dentro do app', [
        { value: 'default', label: 'Navegador padrao do sistema' },
        { value: 'chrome', label: 'Google Chrome' }
      ], async (v) => {
        if (v !== 'chrome') return;
        const r = await window.api.invoke('link:chrome-available');
        if (r.ok && !r.data) toast('Chrome nao encontrado; sera usado o navegador padrao', 'err');
      }),
      row('Testar', 'Abre uma pagina de exemplo no navegador escolhido', [
        el('button', {
          class: 'btn ghost sm',
          onclick: async () => {
            const r = await window.api.invoke('link:open', 'https://www.google.com');
            if (r.ok) toast('Aberto via ' + (r.data === 'chrome' ? 'Chrome' : 'navegador padrao'));
          }
        }, ['Testar'])
      ])
    ]),
    group('Dados', [
      row('Backup das configuracoes', 'Exporte ou restaure tudo em um arquivo JSON', [
        el('button', { class: 'btn ghost sm', onclick: async () => { const r = await window.api.invoke('app:export-config'); if (r.ok && r.data) toast('Exportado'); } }, ['Exportar']),
        el('button', { class: 'btn ghost sm', onclick: async () => { const r = await window.api.invoke('app:import-config'); if (r.ok && r.data) { toast('Importado'); await load(); render(); } } }, ['Importar'])
      ]),
      row('Restaurar padroes', 'Apaga todas as personalizacoes', [
        el('button', {
          class: 'btn danger sm', onclick: async () => {
            if (!confirm(ts('Restaurar todas as configuracoes para o padrao?'))) return;
            await window.api.invoke('app:reset-settings');
            await load(); render(); toast('Configuracoes restauradas');
          }
        }, ['Restaurar'])
      ]),
      row('Reiniciar aplicativo', 'Aplica mudancas que exigem reinicio', [
        el('button', { class: 'btn ghost sm', onclick: () => window.api.invoke('app:relaunch') }, ['Reiniciar'])
      ])
    ])
  ))
});

// =========================================================== APARENCIA
SECTIONS.push({
  id: 'aparencia', icon: svg(ICONS.paintBrush), label: 'Aparencia',
  render: () => el('div', {}, [].concat(
    header('Aparencia', 'Temas, cores, fontes e papel de parede.'),
    group('Tema', [
      select('theme', 'Tema', 'OLED usa preto puro, ideal para telas AMOLED', [
        { value: 'system', label: 'Seguir o sistema' },
        { value: 'dark', label: 'Escuro' },
        { value: 'light', label: 'Claro' },
        { value: 'oled', label: 'OLED (preto puro)' }
      ]),
      color('accentColor', 'Cor de destaque', 'Aplica em botoes, baloes e icones')
    ]),
    group('Texto', [
      text('fontFamily', 'Fonte personalizada', 'Nome de uma fonte instalada. Vazio = padrao', { placeholder: 'Inter, Roboto...' }),
      range('fontScale', 'Tamanho do texto', null, 0.8, 1.6, 0.05, (v) => Math.round(v * 100) + '%')
    ]),
    group('Layout', [
      toggle('compactMode', 'Modo compacto', 'Mais conversas visiveis na lista'),
      toggle('roundedBubbles', 'Baloes arredondados'),
      toggle('hideAdsAndBanners', 'Ocultar banners e avisos do WhatsApp')
    ]),
    group('Papel de parede', [
      row('Imagem de fundo do chat', 'PNG/JPG. Fica atras das mensagens', [
        el('button', {
          class: 'btn ghost sm', onclick: async () => {
            const r = await window.api.invoke('file:pick-image');
            if (r.ok && r.data) { await save({ wallpaper: r.data.dataUrl }); toast('Papel de parede aplicado'); }
          }
        }, ['Escolher']),
        el('button', { class: 'btn ghost sm', onclick: async () => { await save({ wallpaper: '' }); toast('Removido'); } }, ['Remover'])
      ]),
      range('wallpaperOpacity', 'Opacidade do papel de parede', null, 0.05, 1, 0.05, (v) => Math.round(v * 100) + '%')
    ]),
    group('CSS personalizado', [
      (() => {
        const ta = el('textarea', { placeholder: '/* Ex: #pane-side{filter:saturate(1.2)} */' });
        ta.value = S.settings.customCss || '';
        ta.addEventListener('change', () => save({ customCss: ta.value }));
        return el('div', { class: 'row stack' }, [
          el('div', { class: 'label' }, [el('span', {}, ['CSS injetado no WhatsApp Web']), el('small', {}, ['Aplicado imediatamente. Use com cuidado.'])]),
          el('div', { class: 'ctl' }, [ta])
        ]);
      })()
    ])
  ))
});

// =========================================================== PRIVACIDADE
SECTIONS.push({
  id: 'privacidade', icon: svg(ICONS.shieldCheck), label: 'Privacidade',
  render: () => el('div', {}, [].concat(
    header('Privacidade e seguranca', 'Esconda conteudo sensivel e bloqueie o app.'),
    group('Desfoque', [
      toggle('blurMessages', 'Borrar mensagens', 'Aplica na hora; passe o mouse sobre o balao para revelar'),
      toggle('blurChatList', 'Borrar lista de conversas'),
      toggle('blurAvatars', 'Borrar fotos de perfil'),
      toggle('hideChatNames', 'Ocultar nomes dos contatos'),
      toggle('blurWhenUnfocused', 'Borrar tudo quando a janela perder o foco', 'Vale mesmo com as opcoes acima desligadas')
    ]),
    group('Bloqueio do aplicativo', [
      toggle('lockEnabled', 'Bloquear automaticamente'),
      (() => {
        const i = el('input', { type: 'password', value: S.settings.lockPin || '', maxlength: '12', placeholder: 'PIN' });
        i.addEventListener('change', () => save({ lockPin: i.value }));
        return row('PIN de desbloqueio', 'Deixe vazio para desbloquear so com Enter', i);
      })(),
      number('lockAfterMinutes', 'Bloquear apos (minutos de inatividade)', null, { min: '1', max: '240' })
    ]),
    group('Mensagens apagadas', [
      toggle('antiRevoke', 'Registrar mensagens apagadas', 'Guarda o conteudo de mensagens que o remetente apagou'),
      el('div', { class: 'hint' }, ['O registro fica apenas no seu computador, em whatsapp-xtra.json.'])
    ]),
    group('Confirmacao de leitura', [
      toggle('ghostRead', 'Modo fantasma', 'Ve as mensagens sem enviar o duplo check azul para quem enviou'),
      el('div', { class: 'hint' }, [
        'Usa a propria configuracao de privacidade do WhatsApp (sincroniza com o celular), entao vale para todas as conversas 1-a-1 enquanto ligado — o WhatsApp nao permite isso so para uma conversa. Grupos sempre enviam confirmacao de leitura. Requer o modulo wa-js.'
      ])
    ])
  ))
});

// =========================================================== NOTIFICACOES
SECTIONS.push({
  id: 'notificacoes', icon: svg(ICONS.bell), label: 'Notificacoes',
  render: () => el('div', {}, [].concat(
    header('Notificacoes', 'Controle o que aparece e quando.'),
    group('Basico', [
      toggle('notificationsEnabled', 'Notificacoes do sistema'),
      toggle('notificationSound', 'Tocar som'),
      toggle('muteAll', 'Silenciar tudo'),
      toggle('hidePreviewInNotifications', 'Ocultar previa da mensagem', 'Mostra apenas "Nova mensagem"'),
      range('notificationVolume', 'Volume', null, 0, 1, 0.05, (v) => Math.round(v * 100) + '%')
    ]),
    group('Resposta rapida', [
      toggle('quickReplyPopup', 'Janela de resposta rapida', 'Aparece no canto da tela e deixa responder sem abrir o app'),
      number('quickReplyPopupSeconds', 'Fechar sozinha apos (segundos)', 'Nao fecha enquanto voce estiver digitando', { min: '5', max: '120' })
    ]),
    group('Nao perturbe', [
      row('Pausar notificacoes', S.settings.dndUntil > Date.now() ? ts('Ativo ate ') + new Date(S.settings.dndUntil).toLocaleTimeString(window.api.i18n.locale) : 'Nenhuma pausa ativa', [
        el('button', { class: 'btn ghost sm', onclick: async () => { await save({ dndUntil: Date.now() + 30 * 60000 }); render(); } }, ['30 min']),
        el('button', { class: 'btn ghost sm', onclick: async () => { await save({ dndUntil: Date.now() + 60 * 60000 }); render(); } }, ['1 h']),
        el('button', { class: 'btn ghost sm', onclick: async () => { await save({ dndUntil: Date.now() + 480 * 60000 }); render(); } }, ['8 h']),
        el('button', { class: 'btn sm', onclick: async () => { await save({ dndUntil: 0 }); render(); } }, ['Desativar'])
      ])
    ]),
    group('Alertas por palavra-chave', [
      (() => {
        const i = el('input', { type: 'text', value: (S.settings.keywordAlerts || []).join(', '), placeholder: 'urgente, pedido, orcamento' });
        i.addEventListener('change', () => save({ keywordAlerts: i.value.split(',').map((k) => k.trim()).filter(Boolean) }));
        return el('div', { class: 'row stack' }, [
          el('div', { class: 'label' }, [el('span', {}, ['Palavras que sempre notificam']), el('small', {}, ['Separadas por virgula. Furam o modo silencioso.'])]),
          el('div', { class: 'ctl' }, [i])
        ]);
      })()
    ])
  ))
});

// --------------------------------------------------------------- runtime
function render() {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';
  for (const s of SECTIONS) {
    nav.appendChild(el('button', {
      class: s.id === current ? 'on' : '',
      onclick: () => { current = s.id; render(); }
    }, [el('i', { html: s.icon }), s.label]));
  }
  const main = document.getElementById('main');
  main.innerHTML = '';
  const sec = SECTIONS.find((s) => s.id === current) || SECTIONS[0];
  main.appendChild(sec.render());
  main.scrollTop = 0;
}

async function load() {
  const [r, snd, cs, use] = await Promise.all([
    window.api.invoke('app:get-state'),
    window.api.invoke('sound:list'),
    window.api.invoke('sound:contacts'),
    window.api.invoke('sound:usage')
  ]);
  if (r && r.ok) {
    S.settings = r.data.settings || {};
    S.settings.spellcheckLanguagesText = (S.settings.spellcheckLanguages || []).join(',');
    S.quickReplies = r.data.quickReplies || [];
    S.labels = r.data.labels || [];
    S.scheduled = r.data.scheduled || [];
    S.accounts = r.data.accounts || [];
    S.meta = { version: r.data.version, platform: r.data.platform, i18n: r.data.i18n || {} };
    document.getElementById('ver').textContent = tr('menu.versionAuthor', { version: r.data.version }) + ` · ${r.data.platform === 'win32' ? 'Windows' : 'Linux'}`;
  }
  S.sounds = (snd && snd.ok ? snd.data : []) || [];
  S.contactSounds = (cs && cs.ok ? cs.data : {}) || {};
  S.soundUsage = (use && use.ok ? use.data : {}) || {};
}

window.api.on('settings:goto', (id) => { if (id) { current = id; render(); } });
window.api.on('sched:changed', async () => { const r = await window.api.invoke('sched:list'); if (r.ok) { S.scheduled = r.data; if (current === 'agendados') render(); } });

(async () => { await load(); render(); })();
