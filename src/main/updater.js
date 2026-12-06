/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Atualizacao automatica pelos Releases do GitHub (electron-updater).
 *
 * A versao nova e baixada em segundo plano; quando termina, o usuario escolhe
 * reiniciar agora ou depois — no "depois", ela e instalada ao sair do app.
 * Nao ha reinstalacao manual: o instalador NSIS (Windows) e o AppImage (Linux)
 * se substituem sozinhos. O executavel portatil nao tem como se atualizar e
 * fica de fora; .deb/.rpm sao atualizados pelo gerenciador de pacotes.
 */
const { app, dialog, shell } = require('electron');
const { t } = require('../shared/i18n');

const RELEASES_URL = 'https://github.com/devbyrossi/WhatsApp-Xtras/releases';
const CHECK_EVERY_MS = 6 * 3600 * 1000;
const FIRST_CHECK_MS = 20 * 1000;

let autoUpdater = null;
let windows = null;
let manualCheck = false;
let downloadedVersion = null;

function supported() {
  if (!app.isPackaged) return false;
  if (process.env.PORTABLE_EXECUTABLE_DIR) return false; // .exe portatil
  if (process.platform === 'linux' && !process.env.APPIMAGE) return false; // deb/rpm/tar.gz
  // macOS so atualiza sozinho se o app for assinado e notarizado; sem certificado
  // Apple o menu leva para a pagina de releases.
  if (process.platform === 'darwin') return false;
  return true;
}

function parentWindow() {
  const win = windows && windows.getMain && windows.getMain();
  return win && !win.isDestroyed() ? win : undefined;
}

async function promptRestart(version) {
  const { response } = await dialog.showMessageBox(parentWindow(), {
    type: 'info',
    buttons: [t('updater.restartNow'), t('updater.later')],
    defaultId: 0,
    cancelId: 1,
    title: t('updater.readyTitle'),
    message: t('updater.readyMessage', { version }),
    detail: t('updater.readyDetail')
  });
  if (response === 0) {
    // Sem isto o "fechar para a bandeja" engole o quit e a instalacao nao roda
    app.isQuittingApp = true;
    setImmediate(() => autoUpdater.quitAndInstall());
  }
}

function init(deps) {
  windows = deps.windows;
  if (!supported()) return;
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (err) {
    console.warn('[updater] indisponivel:', err.message);
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on('update-available', (info) => {
    console.log(`[updater] versao ${info.version} disponivel, baixando`);
    if (windows.sendToShell) windows.sendToShell('wa:toast', t('updater.downloading', { version: info.version }));
  });

  autoUpdater.on('update-not-available', () => {
    if (!manualCheck) return;
    manualCheck = false;
    dialog.showMessageBox(parentWindow(), {
      type: 'info',
      title: t('updater.title'),
      message: t('updater.upToDate', { version: app.getVersion() })
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    manualCheck = false;
    downloadedVersion = info.version;
    promptRestart(info.version);
  });

  autoUpdater.on('error', (err) => {
    console.warn('[updater] erro:', err && err.message);
    if (!manualCheck) return; // checagem automatica falha em silencio
    manualCheck = false;
    dialog.showMessageBox(parentWindow(), {
      type: 'warning',
      buttons: [t('updater.openReleases'), t('updater.close')],
      title: t('updater.title'),
      message: t('updater.failed'),
      detail: String((err && err.message) || err).slice(0, 300)
    }).then(({ response }) => { if (response === 0) shell.openExternal(RELEASES_URL); });
  });

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS);
}

/** Menu "Verificar atualizacoes": sempre responde algo ao usuario. */
async function checkNow() {
  if (!supported() || !autoUpdater) {
    const { response } = await dialog.showMessageBox(parentWindow(), {
      type: 'info',
      buttons: [t('updater.openReleases'), t('updater.close')],
      title: t('updater.title'),
      message: t('updater.manualOnly')
    });
    if (response === 0) shell.openExternal(RELEASES_URL);
    return;
  }
  if (downloadedVersion) return promptRestart(downloadedVersion);
  manualCheck = true;
  autoUpdater.checkForUpdates().catch(() => {});
}

module.exports = { init, checkNow };
