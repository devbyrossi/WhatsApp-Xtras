/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
const { Menu, app, shell, BrowserWindow } = require('electron');
const { t } = require('../shared/i18n');

/**
 * Fora do --dev a barra de menu nativa nao deve aparecer. `autoHideMenuBar` a
 * mantem escondida, mas o Alt sozinho ainda a revela; bloquear a tecla no
 * before-input-event impede o toggle sem remover o menu da aplicacao — assim os
 * aceleradores (Ctrl+Shift+P, Ctrl+L, Ctrl+F, zoom...) continuam valendo.
 * O WhatsApp roda numa WebContentsView propria, por isso o filtro e registrado
 * em todo webContents criado, e nao so na janela principal.
 */
function blockMenuBarKey() {
  app.on('web-contents-created', (_event, wc) => {
    wc.on('before-input-event', (event, input) => {
      if (input.key === 'Alt' && !input.control && !input.shift && !input.meta) event.preventDefault();
    });
  });
}

/**
 * Menu de contexto dos campos de texto — inclusive o "Digite uma mensagem".
 * O Electron liga o corretor ortografico (webPreferences.spellcheck), mas nao
 * desenha menu nenhum: sem isto o sublinhado vermelho aparece e as sugestoes
 * ficam inacessiveis. So abrimos em campos editaveis; nas mensagens quem manda
 * e o menu do proprio WhatsApp.
 */
function attachSpellCheckMenu(wc) {
  wc.on('context-menu', (_event, params) => {
    // Fora de campos de texto: so imagem e texto selecionado. O WhatsApp so
    // oferece "baixar"; copiar para a area de transferencia nao existia.
    if (!params.isEditable) {
      const extra = [];
      if (params.mediaType === 'image') {
        extra.push({ label: t('menu.copyImage'), click: () => wc.copyImageAt(params.x, params.y) });
      }
      if (params.selectionText && params.selectionText.trim()) {
        extra.push({ role: 'copy', label: t('menu.copy') });
      }
      if (extra.length) Menu.buildFromTemplate(extra).popup({ window: BrowserWindow.fromWebContents(wc) || undefined });
      return;
    }
    const items = [];

    if (params.misspelledWord) {
      const suggestions = params.dictionarySuggestions || [];
      if (suggestions.length) {
        for (const word of suggestions.slice(0, 6)) {
          items.push({ label: word, click: () => wc.replaceMisspelling(word) });
        }
      } else {
        items.push({ label: t('menu.noSuggestions'), enabled: false });
      }
      items.push({ type: 'separator' });
      items.push({
        label: t('menu.addToDictionary'),
        click: () => wc.session.addWordToSpellCheckerDictionary(params.misspelledWord)
      });
      items.push({ type: 'separator' });
    }

    items.push(
      { role: 'undo', label: t('menu.undo') },
      { role: 'redo', label: t('menu.redo') },
      { type: 'separator' },
      { role: 'cut', label: t('menu.cut') },
      { role: 'copy', label: t('menu.copy') },
      { role: 'paste', label: t('menu.paste') },
      { type: 'separator' },
      { role: 'selectAll', label: t('menu.selectAll') }
    );

    Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(wc) || undefined });
  });
}

function build({ store, windows, isDev }) {
  const isMac = process.platform === 'darwin';
  const send = (channel, payload) => {
    const wc = windows.getActiveWebContents();
    if (wc) wc.send(channel, payload);
  };

  const template = [
    {
      label: t('menu.file'),
      submenu: [
        { label: t('menu.accounts'), accelerator: 'CmdOrCtrl+Shift+N', click: () => windows.openSettings('contas') },
        { label: t('menu.preferences'), accelerator: 'CmdOrCtrl+,', click: () => windows.openSettings() },
        { type: 'separator' },
        { label: t('menu.exportSettings'), click: () => windows.getMain().webContents.send('shell:export-config') },
        { label: t('menu.importSettings'), click: () => windows.getMain().webContents.send('shell:import-config') },
        { type: 'separator' },
        { label: t('menu.hideToTray'), accelerator: 'CmdOrCtrl+H', click: () => windows.getMain().hide() },
        { label: t('menu.quit'), accelerator: isMac ? 'Cmd+Q' : 'Ctrl+Q', click: () => { app.isQuittingApp = true; app.quit(); } }
      ]
    },
    {
      label: t('menu.edit'),
      submenu: [
        { role: 'undo', label: t('menu.undo') },
        { role: 'redo', label: t('menu.redo') },
        { type: 'separator' },
        { role: 'cut', label: t('menu.cut') },
        { role: 'copy', label: t('menu.copy') },
        { role: 'paste', label: t('menu.paste') },
        { role: 'selectAll', label: t('menu.selectAll') },
        { type: 'separator' },
        { label: t('menu.findInChat'), accelerator: 'CmdOrCtrl+F', click: () => send('wa:cmd', 'search-chat') }
      ]
    },
    {
      label: t('menu.view'),
      submenu: [
        { label: t('menu.reload'), accelerator: 'CmdOrCtrl+R', click: () => { const wc = windows.getActiveWebContents(); if (wc) wc.reload(); } },
        { label: t('menu.forceReload'), accelerator: 'CmdOrCtrl+Shift+R', click: () => { const wc = windows.getActiveWebContents(); if (wc) wc.reloadIgnoringCache(); } },
        { type: 'separator' },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+Plus', click: () => zoom(0.1) },
        { label: t('menu.zoomOut'), accelerator: 'CmdOrCtrl+-', click: () => zoom(-0.1) },
        { label: t('menu.resetZoom'), accelerator: 'CmdOrCtrl+0', click: () => zoom(0, true) },
        { type: 'separator' },
        { label: t('menu.fullscreen'), accelerator: 'F11', click: () => { const w = windows.getMain(); w.setFullScreen(!w.isFullScreen()); } },
        { label: t('menu.alwaysOnTop'), type: 'checkbox', checked: !!store.get('settings.alwaysOnTop'), click: (mi) => { store.patchSettings({ alwaysOnTop: mi.checked }); windows.getMain().setAlwaysOnTop(mi.checked); } },
        { type: 'separator' },
        { label: t('menu.whatsAppDevTools'), accelerator: 'CmdOrCtrl+Shift+I', click: () => { const wc = windows.getActiveWebContents(); if (wc) wc.toggleDevTools(); } }
      ]
    },
    {
      label: t('menu.tools'),
      submenu: [
        { label: t('menu.xtraPanel'), accelerator: 'CmdOrCtrl+Shift+P', click: () => send('wa:cmd', 'toggle-panel') },
        { type: 'separator' },
        { label: t('menu.bulkSend'), click: () => send('wa:cmd', 'bulk') },
        { label: t('menu.scheduleMessage'), click: () => send('wa:cmd', 'schedule') },
        { label: t('menu.quickReplies'), click: () => send('wa:cmd', 'quick-replies') },
        { label: t('menu.autoReply'), click: () => windows.openSettings('autoreply') },
        { type: 'separator' },
        { label: t('menu.reports'), click: () => send('wa:cmd', 'reports') },
        { label: t('menu.labels'), click: () => send('wa:cmd', 'labels') },
        { type: 'separator' },
        { label: t('menu.exportContacts'), click: () => send('wa:cmd', 'export-contacts') },
        { label: t('menu.exportGroup'), click: () => send('wa:cmd', 'export-group') },
        { label: t('menu.exportChat'), click: () => send('wa:cmd', 'export-chat') },
        { type: 'separator' },
        { label: t('menu.deletedMessages'), click: () => send('wa:cmd', 'deleted-log') },
        { label: t('menu.contactSound'), click: () => send('wa:cmd', 'contact-sound') },
        { label: t('menu.openNumber'), accelerator: 'CmdOrCtrl+Shift+O', click: () => send('wa:cmd', 'open-number') }
      ]
    },
    {
      label: t('menu.privacy'),
      submenu: [
        { label: t('menu.blurMessages'), type: 'checkbox', checked: !!store.get('settings.blurMessages'), click: (mi) => toggle('blurMessages', mi.checked) },
        { label: t('menu.blurChatList'), type: 'checkbox', checked: !!store.get('settings.blurChatList'), click: (mi) => toggle('blurChatList', mi.checked) },
        { label: t('menu.blurAvatars'), type: 'checkbox', checked: !!store.get('settings.blurAvatars'), click: (mi) => toggle('blurAvatars', mi.checked) },
        { label: t('menu.hideNames'), type: 'checkbox', checked: !!store.get('settings.hideChatNames'), click: (mi) => toggle('hideChatNames', mi.checked) },
        { type: 'separator' },
        { label: t('menu.lockNow'), accelerator: 'CmdOrCtrl+L', click: () => send('wa:cmd', 'lock') }
      ]
    },
    {
      label: t('menu.help'),
      submenu: [
        { label: t('menu.keyboardShortcuts'), click: () => send('wa:cmd', 'shortcuts-help') },
        { label: t('menu.dataFolder'), click: () => shell.openPath(app.getPath('userData')) },
        { type: 'separator' },
        { label: t('menu.checkUpdates'), click: () => require('./updater').checkNow() },
        { label: t('menu.githubRepository'), click: () => shell.openExternal('https://github.com/devbyrossi') },
        { label: t('menu.about'), click: () => app.showAboutPanel() },
        { type: 'separator' },
        { label: t('menu.versionAuthor', { version: app.getVersion() }), enabled: false }
      ]
    }
  ];

  function zoom(delta, reset) {
    let z = Number(store.get('settings.zoomFactor', 1)) || 1;
    z = reset ? 1 : Math.min(2.5, Math.max(0.5, +(z + delta).toFixed(2)));
    store.patchSettings({ zoomFactor: z });
    windows.applyZoom();
  }

  function toggle(key, val) {
    store.patchSettings({ [key]: val });
    windows.pushSettings();
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  if (!isDev) blockMenuBarKey();
}

module.exports = { build, attachSpellCheckMenu };
