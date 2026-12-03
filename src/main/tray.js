/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
const { Tray, Menu, nativeImage, app } = require('electron');
const path = require('path');
const fs = require('fs');
const { t } = require('../shared/i18n');

let tray = null;
let ctx = null;
let lastBadge = 0;

function iconFor(badge) {
  const base = path.join(__dirname, '..', '..', 'assets', badge > 0 ? 'tray-badge.png' : 'tray.png');
  const fallback = path.join(__dirname, '..', '..', 'assets', 'icon.png');
  const p = fs.existsSync(base) ? base : fallback;
  const img = nativeImage.createFromPath(p);
  return process.platform === 'win32' ? img.resize({ width: 16, height: 16 }) : img.resize({ width: 22, height: 22 });
}

function create({ store, windows }) {
  ctx = { store, windows };
  try {
    tray = new Tray(iconFor(0));
  } catch (err) {
    console.warn('[tray] indisponivel:', err.message);
    return null;
  }
  tray.setToolTip('WhatsApp Xtra');
  tray.on('click', () => {
    const w = windows.getMain();
    if (!w) return;
    w.isVisible() && w.isFocused() ? w.hide() : windows.showMain();
  });
  rebuild();
  return tray;
}

function rebuild() {
  if (!tray || !ctx) return;
  const { store, windows } = ctx;
  const accounts = store.get('accounts', []);
  const dndActive = store.get('settings.dndUntil', 0) > Date.now();

  const menu = Menu.buildFromTemplate([
    { label: `WhatsApp Xtra v${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: t('tray.open'), click: () => windows.showMain() },
    {
      label: t('tray.accounts'),
      submenu: accounts.map((a) => ({
        label: a.badge ? `${a.name} (${a.badge})` : a.name,
        type: 'radio',
        checked: store.get('activeAccount') === a.id,
        click: () => { windows.showMain(); windows.switchAccount(a.id); }
      }))
    },
    { type: 'separator' },
    {
      label: t('tray.doNotDisturb'),
      submenu: [
        { label: dndActive ? t('tray.disable') : t('tray.enabledUntil'), enabled: dndActive, click: () => setDnd(0) },
        { label: t('tray.minutes30'), click: () => setDnd(30) },
        { label: t('tray.hour1'), click: () => setDnd(60) },
        { label: t('tray.hours8'), click: () => setDnd(480) }
      ]
    },
    {
      label: t('tray.muteAll'),
      type: 'checkbox',
      checked: !!store.get('settings.muteAll'),
      click: (mi) => { store.patchSettings({ muteAll: mi.checked }); rebuild(); }
    },
    {
      label: t('tray.privacyMode'),
      type: 'checkbox',
      checked: !!store.get('settings.blurMessages'),
      click: (mi) => {
        store.patchSettings({ blurMessages: mi.checked, blurChatList: mi.checked });
        windows.pushSettings();
        rebuild();
      }
    },
    { type: 'separator' },
    { label: t('tray.preferences'), click: () => windows.openSettings() },
    { label: t('tray.reload'), click: () => windows.eachView((wc) => wc.reload()) },
    { type: 'separator' },
    { label: t('tray.quit'), click: () => { app.isQuittingApp = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
}

function setDnd(minutes) {
  if (!ctx) return;
  ctx.store.patchSettings({ dndUntil: minutes ? Date.now() + minutes * 60000 : 0 });
  rebuild();
}

function updateBadge(count) {
  if (!tray) return;
  if (count === lastBadge) return;
  lastBadge = count;
  try {
    tray.setImage(iconFor(count));
    tray.setToolTip(count ? t('tray.unread', { count }) : t('common.appName'));
  } catch (_) {}
  rebuild();
}

module.exports = { create, rebuild, updateBadge, setDnd };
