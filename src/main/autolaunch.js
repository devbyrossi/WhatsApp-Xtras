/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Inicio automatico com o sistema.
 * Windows/macOS: API nativa do Electron.
 * Linux: arquivo .desktop em ~/.config/autostart (funciona em GNOME/KDE/XFCE).
 */
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DESKTOP_FILE = path.join(os.homedir(), '.config', 'autostart', 'whatsapp-xtra.desktop');
// Nome antigo do app: se sobrar essa entrada, o item some da lista de
// inicializacao (troca de nome nao apaga sozinho o arquivo antigo) mas o
// atalho continua funcionando e aparece duplicado. Removemos uma vez.
const LEGACY_DESKTOP_FILE = path.join(os.homedir(), '.config', 'autostart', 'whatsapp-plus.desktop');

function sync(store) {
  const enabled = !!store.get('settings.autoLaunch');
  const hidden = !!store.get('settings.startMinimized');

  try { if (fs.existsSync(LEGACY_DESKTOP_FILE)) fs.unlinkSync(LEGACY_DESKTOP_FILE); } catch (_) {}

  if (process.platform === 'linux') return syncLinux(enabled, hidden);

  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: hidden,
      // Em dev o executable e o proprio electron; apontamos para o projeto
      path: app.isPackaged ? process.execPath : process.execPath,
      args: app.isPackaged ? (hidden ? ['--hidden'] : []) : [path.join(__dirname, '..', '..')]
    });
  } catch (err) {
    console.warn('[autolaunch]', err.message);
  }
}

function syncLinux(enabled, hidden) {
  try {
    if (!enabled) {
      if (fs.existsSync(DESKTOP_FILE)) fs.unlinkSync(DESKTOP_FILE);
      return;
    }
    fs.mkdirSync(path.dirname(DESKTOP_FILE), { recursive: true });
    // APPIMAGE existe quando rodando via AppImage; senao usamos o execPath
    const exec = process.env.APPIMAGE || process.execPath;
    const args = hidden ? ' --hidden' : '';
    const content = [
      '[Desktop Entry]',
      'Type=Application',
      'Name=WhatsApp Xtra',
      'Comment=Cliente WhatsApp Web turbinado',
      `Exec="${exec}"${args}`,
      'Icon=whatsapp-xtra',
      'Terminal=false',
      'X-GNOME-Autostart-enabled=true',
      'StartupNotify=false',
      ''
    ].join('\n');
    fs.writeFileSync(DESKTOP_FILE, content, 'utf8');
    fs.chmodSync(DESKTOP_FILE, 0o755);
  } catch (err) {
    console.warn('[autolaunch:linux]', err.message);
  }
}

function isEnabled() {
  if (process.platform === 'linux') return fs.existsSync(DESKTOP_FILE);
  try { return app.getLoginItemSettings().openAtLogin; } catch (_) { return false; }
}

module.exports = { sync, isEnabled };
