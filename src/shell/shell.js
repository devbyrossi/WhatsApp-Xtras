/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
// ---------------------------------------------------------------------------
// O shell fica atras da view do WhatsApp. Ele existe para:
//   1. tocar os sons de notificacao (o processo principal nao toca audio);
//   2. mostrar a tela de erro quando a pagina nao carrega;
//   3. repassar os comandos de menu que precisam de um documento.
// ---------------------------------------------------------------------------
const $ = (s) => document.querySelector(s);
const tr = (key, variables) => window.api.i18n.t(key, variables);
document.documentElement.lang = window.api.i18n.locale;
document.documentElement.dir = window.api.i18n.direction;
$('#loading-label').textContent = tr('shell.loadingWhatsApp');
$('#splash-encrypted span').textContent = tr('shell.encrypted');
$('#splash-version').textContent = tr('shell.version', { version: window.api.version || '' });
$('#error-title').textContent = tr('shell.connectionError');
$('#btn-retry').textContent = tr('shell.tryAgain');
$('#btn-quit').textContent = tr('shell.quit');

// Logo da marca nas telas de carregamento e de erro
(function applyLogo() {
  const url = window.api && window.api.logoDataUrl;
  if (!url) return;
  for (const el of document.querySelectorAll('.logo')) {
    el.style.backgroundImage = `url("${url}")`;
  }
})();

// ------------------------------------------------------------------- audio
let ctxUnlocked = false;
const pool = [];

function play({ url, volume }) {
  try {
    const a = pool.find((x) => x.ended || x.paused) || new Audio();
    if (pool.length < 4 && !pool.includes(a)) pool.push(a);
    a.src = url;
    a.volume = Math.max(0, Math.min(1, volume == null ? 0.8 : volume));
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) {
      p.catch((err) => {
        // Autoplay bloqueado ate a primeira interacao do usuario na janela
        if (!ctxUnlocked) console.warn('[sound] aguardando interacao:', err.name);
      });
    }
  } catch (err) {
    console.warn('[sound]', err.message);
  }
}

// Destrava o autoplay assim que houver qualquer interacao
['click', 'keydown', 'mousedown'].forEach((ev) => {
  window.addEventListener(ev, () => { ctxUnlocked = true; }, { once: true });
});

window.api.on('sound:play', play);

// ------------------------------------------------------- badge da barra de tarefas
// O processo principal nao desenha imagens; aqui temos canvas. Ele pede o
// numero, devolvemos o PNG pronto para virar overlay do icone.
window.api.on('badge:draw', ({ count }) => {
  try {
    // Imagem maior para o Windows reduzir com nitidez. Uma alpha muito baixa
    // mistura o preto com o icone verde de baixo e faz o badge parecer verde.
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');

    const label = count > 99 ? '99+' : String(count);
    const cx = size / 2;
    const r = size / 2 - 4;

    // Igual ao app oficial: circulo preto translucido, borda branca e
    // numero branco — o icone por baixo aparece atraves do fundo.
    g.beginPath();
    g.arc(cx, cx, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0, 0, 0, 0.92)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.stroke();

    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${label.length > 2 ? 25 : 33}px "Segoe UI", Roboto, sans-serif`;
    g.fillText(label, cx, cx + 2);

    window.api.send('badge:image', { count, dataUrl: c.toDataURL('image/png') });
  } catch (err) {
    console.warn('[badge]', err.message);
  }
});

// ------------------------------------------------------------------- erro
let retryTimer = null;
let secs = 0;

window.api.on('wa:load-error', ({ desc, code }) => {
  $('#splash').classList.add('hidden');
  $('#error').classList.remove('hidden');
  $('#error-msg').textContent = describe(code, desc);
  secs = 5;
  clearInterval(retryTimer);
  retryTimer = setInterval(() => {
    secs--;
    $('#countdown').textContent = secs > 0 ? tr('shell.retryIn', { seconds: secs }) : tr('shell.reconnecting');
    if (secs <= 0) clearInterval(retryTimer);
  }, 1000);
});

function describe(code, desc) {
  if (code === -106 || code === -105 || code === -137) return tr('shell.offline');
  if (code === -7 || code === -118) return tr('shell.timeout');
  return desc || tr('shell.unknownLoadError');
}

$('#btn-retry').onclick = () => {
  $('#error').classList.add('hidden');
  $('#splash').classList.remove('hidden');
  clearInterval(retryTimer);
  window.api.invoke('accounts:reload');
};

$('#btn-quit').onclick = () => window.api.invoke('app:quit');

// ------------------------------------------------------- comandos de menu
window.api.on('shell:export-config', () => window.api.invoke('app:export-config'));
window.api.on('shell:import-config', () => window.api.invoke('app:import-config'));
window.api.on('shell:add-account', () => window.api.invoke('win:open-settings', 'contas'));
