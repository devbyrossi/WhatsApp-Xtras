/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
const { globalShortcut } = require('electron');

function register({ store, windows }) {
  const bind = (accel, fn) => {
    try { globalShortcut.register(accel, fn); } catch (err) { console.warn('[shortcut]', accel, err.message); }
  };

  // Mostrar/ocultar o app de qualquer lugar
  bind('CommandOrControl+Alt+W', () => {
    const w = windows.getMain();
    if (!w) return;
    w.isVisible() && w.isFocused() ? w.hide() : windows.showMain();
  });

  // Alternar contas rapidamente (Ctrl+Alt+1..9)
  for (let i = 1; i <= 9; i++) {
    bind(`CommandOrControl+Alt+${i}`, () => {
      const accounts = store.get('accounts', []);
      const acc = accounts[i - 1];
      if (acc) { windows.showMain(); windows.switchAccount(acc.id); }
    });
  }

  // Panico: borra tudo instantaneamente
  bind('CommandOrControl+Alt+B', () => {
    const on = !store.get('settings.blurMessages');
    store.patchSettings({ blurMessages: on, blurChatList: on, blurAvatars: on });
    windows.pushSettings();
  });
}

function unregisterAll() {
  globalShortcut.unregisterAll();
}

module.exports = { register, unregisterAll };
