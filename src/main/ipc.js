/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
const { ipcMain, app, dialog, shell, Notification, clipboard, nativeTheme, nativeImage, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const i18n = require('../shared/i18n');
const { t } = i18n;

function register({ store, windows, scheduler, msgdb, sounds, browser, isDev }) {
  const ok = (data) => ({ ok: true, data });
  const fail = (err) => ({ ok: false, error: String(err && err.message || err) });

  // -------------------------------------------------------------- settings
  const maskPin = (s) => Object.assign({}, s, { lockPin: '', lockPinSet: !!s.lockPin });

  // Confere o PIN aqui, com limite de tentativas: 4 digitos caem em segundos sem isso
  let pinFails = 0;
  let pinBlockedUntil = 0;
  ipcMain.handle('lock:verify', (_e, pin) => {
    const stored = store.get('settings.lockPin', '');
    if (!stored) return ok(true);
    if (Date.now() < pinBlockedUntil) return fail(t('security.tooManyAttempts'));
    if (String(pin) === String(stored)) { pinFails = 0; return ok(true); }
    if (++pinFails >= 5) { pinFails = 0; pinBlockedUntil = Date.now() + 60000; }
    return fail(t('security.wrongPin'));
  });

  ipcMain.handle('app:get-state', (_e) => {
    const systemPreference = (app.getPreferredSystemLanguages && app.getPreferredSystemLanguages()[0]) || app.getLocale();
    const systemDescriptor = i18n.getLocaleDescriptor(systemPreference);
    return ok({
      settings: fromPage(_e) ? maskPin(store.get('settings')) : store.get('settings'),
      accounts: store.get('accounts', []),
      activeAccount: store.get('activeAccount'),
      quickReplies: store.get('quickReplies', []),
      labels: store.get('labels', []),
      chatLabels: store.get('chatLabels', {}),
      scheduled: store.get('scheduled', []),
      notes: store.get('notes', {}),
      version: app.getVersion(),
      platform: process.platform,
      isDev,
      i18n: {
        active: i18n.getLocale(),
        system: systemPreference,
        systemName: systemDescriptor.name,
        available: i18n.localeDescriptors(i18n.getLocale())
      }
    });
  });

  // ---------------------------------------------------------------- seguranca
  // O codigo do Xtra roda no MESMO mundo JavaScript da pagina do WhatsApp, entao
  // qualquer script dali (ou um XSS vindo do conteudo de uma mensagem) consegue
  // chamar estes canais. Tudo que toca o sistema e validado aqui, no main.
  const fromPage = (e) => {
    let hit = false;
    windows.eachView((wc) => { if (wc === e.sender) hit = true; });
    return hit;
  };
  const userData = path.resolve(app.getPath('userData'));
  const savedByUser = new Set(); // caminhos que o usuario escolheu num dialogo
  const RUNNABLE = /\.(exe|bat|cmd|com|msi|msp|scr|pif|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|jar|lnk|url|reg|dll|sh|command|app|appimage|desktop|dmg|pkg|deb|rpm)$/i;
  const insideUserData = (p) => { const r = path.resolve(p); return r === userData || r.startsWith(userData + path.sep); };
  const mayOpen = (p) => {
    if (!p || typeof p !== 'string' || p.length > 1024) return false;
    const r = path.resolve(p);
    if (RUNNABLE.test(r)) return false;
    return insideUserData(r) || savedByUser.has(r);
  };
  // Configuracoes que a pagina nao pode mexer: abrem o sistema ou desligam protecoes
  const PAGE_LOCKED = new Set(['lockPin', 'lockEnabled', 'lockAfterMinutes', 'externalBrowser',
    'autoLaunch', 'disableWaJs', 'hardwareAcceleration', 'language', 'customCss']);
  const KNOWN_SETTINGS = new Set(Object.keys(require('./store').DEFAULTS.settings));

  // Preload em sandbox pede aqui o que antes lia do disco (so as views de conta)
  ipcMain.on('xtra:boot', (e, locale) => {
    e.returnValue = fromPage(e) ? require('./bootdata').get(String(locale || '')) : null;
  });

  ipcMain.handle('app:set-settings', (_e, partial) => {
    if (partial && typeof partial === 'object' && !Array.isArray(partial)) {
      // So chaves conhecidas, do mesmo tipo do padrao (barra __proto__ & cia)
      const defaults = require('./store').DEFAULTS.settings;
      const clean = {};
      for (const k of Object.keys(partial)) {
        if (!KNOWN_SETTINGS.has(k)) continue;
        if (fromPage(_e) && PAGE_LOCKED.has(k)) continue;
        const want = Array.isArray(defaults[k]) ? 'array' : typeof defaults[k];
        const got = Array.isArray(partial[k]) ? 'array' : typeof partial[k];
        if (want === got) clean[k] = partial[k];
      }
      partial = clean;
    }
    if (!partial || typeof partial !== 'object' || Array.isArray(partial)) return fail(t('errors.invalidSettings'));
    if ('language' in partial) {
      const requested = String(partial.language || '');
      if (requested !== 'system' && !i18n.availableLocales().includes(requested)) {
        return fail(t('language.invalid'));
      }
      partial = { ...partial, language: requested };
    }
    const s = store.patchSettings(partial);
    applySideEffects(partial, { store, windows });
    windows.pushSettings();
    windows.sendToShell('wa:settings', { settings: s });
    broadcastSettingsToWindows(s);
    return ok(s);
  });

  ipcMain.handle('app:reset-settings', () => {
    store.reset();
    windows.pushSettings();
    return ok(store.get('settings'));
  });

  ipcMain.handle('app:export-config', async () => {
    const r = await dialog.showSaveDialog({ defaultPath: 'whatsapp-xtra-config.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return ok(null);
    return ok(store.exportTo(r.filePath));
  });

  ipcMain.handle('app:import-config', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return ok(null);
    try {
      store.importFrom(r.filePaths[0]);
      windows.pushSettings();
      return ok(true);
    } catch (err) { return fail(err); }
  });

  // -------------------------------------------------------------- contas
  ipcMain.handle('accounts:list', () => ok(store.get('accounts', [])));

  ipcMain.handle('accounts:add', (_e, arg) => {
    const options = (arg && typeof arg === 'object') ? arg : { name: arg };
    const accounts = store.get('accounts', []);
    const id = 'acc' + Date.now().toString(36);
    const palette = ['#25D366', '#53BDEB', '#FFAB00', '#F15C6D', '#A67BF7', '#00A884'];
    const acc = { id, name: options.name || t('defaults.accountNumber', { number: accounts.length + 1 }), color: palette[accounts.length % palette.length], badge: 0, muted: false };
    accounts.push(acc);
    store.set('accounts', accounts);
    // `from` marca de onde veio: enquanto o QR nao for lido, a conta pode ser
    // descartada e o usuario volta para onde estava.
    if (options.from) store.set('pendingAccount', { id, from: options.from });
    windows.addAccount(acc);
    broadcastAccounts(accounts);
    windows.pushSettings();
    return ok(acc);
  });

  /** Desiste da conta recem-criada: apaga e volta para a conta anterior. */
  ipcMain.handle('accounts:cancel-pending', () => {
    const pending = store.get('pendingAccount', null);
    if (!pending) return fail(t('errors.accountNotFound'));
    store.set('pendingAccount', null);
    const accounts = store.get('accounts', []);
    const target = accounts.find((a) => a.id === pending.from) || accounts.find((a) => a.id !== pending.id);
    if (target) windows.switchAccount(target.id);
    if (accounts.length > 1) {
      const rest = accounts.filter((a) => a.id !== pending.id);
      store.set('accounts', rest);
      windows.removeAccount(pending.id);
      broadcastAccounts(rest);
    }
    windows.pushSettings();
    return ok(true);
  });

  ipcMain.handle('accounts:remove', (_e, id) => {
    let accounts = store.get('accounts', []);
    if (accounts.length <= 1) return fail(t('errors.oneAccountRequired'));
    accounts = accounts.filter((a) => a.id !== id);
    store.set('accounts', accounts);
    windows.removeAccount(id);
    if (store.get('activeAccount') === id) windows.switchAccount(accounts[0].id);
    broadcastAccounts(accounts);
    return ok(accounts);
  });

  ipcMain.handle('accounts:update', (_e, { id, patch }) => {
    const accounts = store.get('accounts', []);
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return fail(t('errors.accountNotFound'));
    Object.assign(acc, patch);
    store.set('accounts', accounts);
    broadcastAccounts(accounts);
    return ok(acc);
  });

  ipcMain.handle('accounts:switch', (_e, id) => { windows.switchAccount(id); return ok(id); });
  ipcMain.handle('accounts:reload', (_e, id) => {
    windows.eachView((wc, accId) => { if (!id || accId === id) wc.reload(); });
    return ok(true);
  });
  ipcMain.handle('accounts:logout', async (_e, id) => {
    const { session } = require('electron');
    await session.fromPartition(`persist:wa-${id}`).clearStorageData();
    windows.eachView((wc, accId) => { if (accId === id) wc.reload(); });
    return ok(true);
  });

  // -------------------------------------------------------------- janela
  ipcMain.handle('win:action', (_e, action) => {
    const w = windows.getMain();
    if (!w) return fail(t('errors.windowUnavailable'));
    if (action === 'minimize') w.minimize();
    else if (action === 'maximize') w.isMaximized() ? w.unmaximize() : w.maximize();
    else if (action === 'close') w.close();
    else if (action === 'devtools') { const wc = windows.getActiveWebContents(); if (wc) wc.toggleDevTools(); }
    return ok(true);
  });

  ipcMain.handle('win:open-settings', (_e, section) => { windows.openSettings(section); return ok(true); });
  ipcMain.handle('win:zoom', (_e, delta) => {
    let z = Number(store.get('settings.zoomFactor', 1)) || 1;
    z = delta === 0 ? 1 : Math.min(2.5, Math.max(0.5, +(z + delta).toFixed(2)));
    store.patchSettings({ zoomFactor: z });
    windows.applyZoom();
    return ok(z);
  });

  // -------------------------------------------------------------- respostas rapidas
  ipcMain.handle('qr:list', () => ok(store.get('quickReplies', [])));
  ipcMain.handle('qr:save', (_e, item) => {
    const list = store.get('quickReplies', []);
    const i = list.findIndex((q) => q.id === item.id);
    if (i >= 0) list[i] = item; else list.push({ ...item, id: item.id || 'qr' + Date.now().toString(36) });
    store.set('quickReplies', list);
    windows.pushSettings();
    return ok(list);
  });
  ipcMain.handle('qr:remove', (_e, id) => {
    const list = store.get('quickReplies', []).filter((q) => q.id !== id);
    store.set('quickReplies', list);
    windows.pushSettings();
    return ok(list);
  });

  // -------------------------------------------------------------- etiquetas
  ipcMain.handle('labels:save', (_e, label) => {
    const list = store.get('labels', []);
    const i = list.findIndex((l) => l.id === label.id);
    if (i >= 0) list[i] = label; else list.push({ ...label, id: label.id || 'lb' + Date.now().toString(36) });
    store.set('labels', list);
    windows.pushSettings();
    return ok(list);
  });
  ipcMain.handle('labels:remove', (_e, id) => {
    store.set('labels', store.get('labels', []).filter((l) => l.id !== id));
    const map = store.get('chatLabels', {});
    for (const k of Object.keys(map)) map[k] = (map[k] || []).filter((x) => x !== id);
    store.set('chatLabels', map);
    windows.pushSettings();
    return ok(true);
  });
  ipcMain.handle('labels:assign', (_e, { chatId, labelIds }) => {
    const map = store.get('chatLabels', {});
    map[chatId] = labelIds;
    store.set('chatLabels', map);
    windows.pushSettings();
    return ok(map);
  });

  // -------------------------------------------------------------- notas por chat
  ipcMain.handle('notes:set', (_e, { chatId, text }) => {
    const notes = store.get('notes', {});
    if (text) notes[chatId] = text; else delete notes[chatId];
    store.set('notes', notes);
    return ok(true);
  });

  // -------------------------------------------------------------- agendamento
  ipcMain.handle('sched:list', () => ok(store.get('scheduled', [])));
  ipcMain.handle('sched:add', (_e, job) => ok(scheduler.add(job)));
  ipcMain.handle('sched:remove', (_e, id) => ok(scheduler.remove(id)));
  ipcMain.handle('sched:update', (_e, { id, patch }) => ok(scheduler.update(id, patch)));
  ipcMain.handle('sched:run-now', (_e, id) => ok(scheduler.runNow(id)));

  // -------------------------------------------------------------- historico de mensagens
  // O preload injeta { accountId } nos canais db:*; a janela de preferencias
  // manda a string direto. Aceita as duas formas.
  const accOf = (arg) => (typeof arg === 'string' ? arg : (arg && arg.accountId)) || store.get('activeAccount');

  ipcMain.on('db:put', (_e, { accountId, message }) => {
    if (!store.get('settings.storeMessages')) return;
    msgdb.put(accountId, message);
  });

  ipcMain.on('db:media', (_e, { accountId, msgId, ext, base64, mimetype, filename }) => {
    if (!store.get('settings.storeMessages') || !store.get('settings.storeMedia')) return;
    const max = Number(store.get('settings.mediaMaxMB', 8)) * 1024 * 1024;
    if (!base64 || Buffer.byteLength(base64, 'base64') > max) return;
    msgdb.attachMedia(accountId, msgId, { ext, base64, mimetype, filename });
  });

  ipcMain.handle('db:mark-deleted', (_e, { accountId, msgId, extra }) => {
    const rec = msgdb.markDeleted(accountId, msgId, extra);
    // Nao devolvemos caminhos de arquivo para a pagina
    const safe = Object.assign({}, rec, { media: undefined, hasMedia: !!(rec.media && rec.media.file), mimetype: (rec.media && rec.media.mimetype) || '' });
    windows.broadcastToViews('wa:deleted-added', safe);
    const w = windows.getSettingsWin();
    if (w && !w.isDestroyed()) w.webContents.send('wa:deleted-added', safe);
    return ok(safe);
  });

  ipcMain.handle('db:get', (_e, arg) => ok(msgdb.get(accOf(arg), arg && arg.msgId)));

  ipcMain.handle('db:list-deleted', (_e, arg) => {
    const { chatId, query, limit, offset } = arg || {};
    return ok(msgdb.listDeleted(accOf(arg), { chatId, query, limit, offset }));
  });

  ipcMain.handle('db:get-media', (_e, arg) => {
    const m = msgdb.getMedia(accOf(arg), arg && arg.msgId);
    return ok(m ? { dataUrl: m.dataUrl, mimetype: m.mimetype } : null);
  });

  ipcMain.handle('db:save-media', async (_e, arg) => {
    const { msgId, filename } = arg || {};
    const m = msgdb.getMedia(accOf(arg), msgId);
    if (!m) return fail(t('errors.mediaNotFound'));
    const r = await dialog.showSaveDialog({ defaultPath: filename || path.basename(m.path) });
    if (r.canceled) return ok(null);
    fs.writeFileSync(r.filePath, m.buffer); // o arquivo em disco esta cifrado
    savedByUser.add(path.resolve(r.filePath));
    return ok(r.filePath);
  });

  ipcMain.handle('db:stats', (_e, arg) => ok(msgdb.stats(accOf(arg))));
  ipcMain.handle('db:summary', (_e, arg) => ok(msgdb.summary(accOf(arg), arg && arg.since, arg && arg.days)));
  ipcMain.handle('db:report', (_e, arg) => ok(msgdb.report(accOf(arg), { since: arg && arg.since })));
  ipcMain.handle('db:clear', async (_e, arg) => {
    // Apagar o historico e irreversivel: a pagina nao decide sozinha
    if (fromPage(_e)) {
      const { response } = await dialog.showMessageBox({
        type: 'warning', buttons: [t('security.confirmClear'), t('security.cancel')], defaultId: 1, cancelId: 1,
        title: t('security.clearTitle'), message: t('security.clearMessage')
      });
      if (response !== 0) return fail(t('security.cancelled'));
    }
    return ok(msgdb.clear(accOf(arg)));
  });

  // -------------------------------------------------------------- sons
  ipcMain.handle('sound:list', () => ok(sounds.list()));
  ipcMain.handle('sound:preview', (_e, id) => ok(sounds.playId(id, store.get('settings.notificationVolume', 0.8), true)));
  ipcMain.handle('sound:contacts', () => ok(sounds.contactSounds()));
  ipcMain.handle('sound:set-contact', (_e, { chatId, value }) => {
    const map = sounds.setContactSound(chatId, value);
    windows.pushSettings();
    return ok(map);
  });
  ipcMain.handle('sound:pick', async () => {
    const r = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: t('fileDialog.audio'), extensions: ['wav', 'mp3', 'ogg', 'm4a', 'aac', 'flac'] }]
    });
    if (r.canceled) return ok(null);
    try {
      // Importa uma copia: guardar so o caminho perderia o som se o arquivo
      // original fosse apagado ou movido.
      const imported = sounds.importFile(r.filePaths[0]);
      return ok({ id: imported.id, name: imported.label, path: imported.path });
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('sound:remove', (_e, id) => {
    const done = sounds.removeUser(id);
    if (done) windows.pushSettings();
    return ok(done);
  });

  ipcMain.handle('sound:usage', () => ok(sounds.usage()));

  ipcMain.handle('sound:prune', () => {
    const removed = sounds.pruneUnused();
    if (removed.length) windows.pushSettings();
    return ok(removed);
  });

  ipcMain.handle('sound:open-folder', () => {
    const dir = sounds.userDir();
    try { require('fs').mkdirSync(dir, { recursive: true }); } catch (_) {}
    shell.openPath(dir);
    return ok(dir);
  });

  // -------------------------------------------------------------- links externos
  ipcMain.handle('link:open', (_e, url) => {
    const r = browser.open(url);
    return r.ok ? ok(r.via) : fail(r.error);
  });
  ipcMain.handle('link:chrome-available', () => ok(browser.hasChrome()));

  // -------------------------------------------------------------- envio em massa
  ipcMain.handle('bulk:pick-file', async () => {
    const r = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: t('fileDialog.contactList'), extensions: ['csv', 'txt'] }]
    });
    if (r.canceled) return ok(null);
    const content = fs.readFileSync(r.filePaths[0], 'utf8');
    return ok({ path: r.filePaths[0], content });
  });

  ipcMain.handle('bulk:log', (_e, entry) => {
    const hist = store.get('bulkHistory', []);
    hist.unshift({ ...entry, at: Date.now() });
    store.set('bulkHistory', hist.slice(0, 200));
    return ok(true);
  });

  // -------------------------------------------------------------- exportacao
  ipcMain.handle('export:save', async (_e, { suggestedName, content, mime }) => {
    const ext = (suggestedName || 'export.csv').split('.').pop();
    const r = await dialog.showSaveDialog({ defaultPath: suggestedName, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (r.canceled) return ok(null);
    fs.writeFileSync(r.filePath, content, mime === 'base64' ? 'base64' : 'utf8');
    savedByUser.add(path.resolve(r.filePath));
    return ok(r.filePath);
  });

  ipcMain.handle('shell:open-path', (_e, p) => {
    const target = p || userData;
    if (!mayOpen(target)) return fail('caminho bloqueado');
    shell.openPath(path.resolve(target));
    return ok(true);
  });
  ipcMain.handle('shell:open-external', (_e, url) => {
    // Esquemas como file:, ms-msdt: ou protocolos de app executam coisas: so web e e-mail
    try {
      const u = new URL(String(url));
      if (['http:', 'https:', 'mailto:'].includes(u.protocol) && String(url).length <= 4096) shell.openExternal(u.href);
    } catch (_) {}
    return ok(true);
  });
  ipcMain.handle('shell:show-item', (_e, p) => {
    if (!mayOpen(p) && !(typeof p === 'string' && insideUserData(p))) return fail('caminho bloqueado');
    shell.showItemInFolder(path.resolve(p));
    return ok(true);
  });

  ipcMain.handle('file:pick-image', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: t('fileDialog.image'), extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (r.canceled) return ok(null);
    const p = r.filePaths[0];
    const b64 = fs.readFileSync(p).toString('base64');
    const ext = path.extname(p).slice(1).toLowerCase();
    return ok({ path: p, dataUrl: `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${b64}` });
  });

  ipcMain.handle('file:pick-audio', async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: t('fileDialog.audio'), extensions: ['mp3', 'wav', 'ogg', 'm4a'] }] });
    return ok(r.canceled ? null : r.filePaths[0]);
  });

  // -------------------------------------------------------------- notificacoes vindas da pagina
  ipcMain.on('wa:notification', (_e, payload) => {
    const s = store.get('settings');
    if (!s.notificationsEnabled) return;
    if (s.dndUntil && Date.now() < s.dndUntil) return;
    // Segunda barreira: Canal e status nao viram aviso mesmo se escaparem da
    // pagina — sao conteudos que o usuario nao encontra na lista de conversas.
    const from = String(payload.chatId || '');
    if (from.includes('status@broadcast') || from.endsWith('@newsletter')) return;

    const keyword = payload.keyword || null;
    const muted = !!(s.muteAll || payload.chatMuted);
    // Palavra-chave fura o silencioso; o resto respeita mudo e som por contato
    if (muted && !keyword) return;

    const contactSound = sounds.contactSoundFor(payload.soundChatIds || payload.chatId);
    if (contactSound === 'none' && !keyword) return;

    const accounts = store.get('accounts', []);
    const activeId = store.get('activeAccount');
    const fromAccount = payload.accountId || activeId;
    const account = accounts.find((a) => a.id === fromAccount) || null;
    // Com uma conta so, citar o nome dela e ruido; com varias, e o que diz de
    // onde veio a mensagem.
    const multi = accounts.length > 1;

    const hide = s.hidePreviewInNotifications;
    const title = hide ? 'WhatsApp Xtra' : ((keyword ? '⭐ ' : '') + (payload.title || 'WhatsApp'));
    const body = hide ? t('notification.newMessage') : (payload.body || '');

    // Com o app em primeiro plano, a propria conversa/lista ja mostra a nova
    // mensagem — mas isso vale somente para a conta que esta na tela. Mensagem
    // de outra conta continua invisivel para o usuario, entao ela avisa mesmo
    // com o app em foco: era o furo principal do uso com varias contas.
    const appIsForeground = windows.isMainFocused() && fromAccount === activeId;

    // Em segundo plano, a janela propria fica no canto inferior direito e
    // permite responder sem abrir a conversa. O toast do Windows e o fallback.
    // Conversa silenciada nunca abre popup: mesmo quando uma palavra-chave
    // fura o silencio, o aviso discreto do sistema basta.
    const quickPopupShown = !appIsForeground && !hide && !muted && require('./quickreply').show({
      accountId: fromAccount,
      accountName: multi && account ? account.name : '',
      accountAvatar: multi && account ? (account.avatar || '') : '',
      accountColor: account ? account.color : '',
      chatId: payload.chatId,
      title: payload.title,
      body: payload.body,
      avatar: payload.avatar,
      avatarUrl: payload.avatarUrl,
      isGroup: payload.isGroup,
      thumb: payload.thumb,
      time: payload.time
    });

    if (!appIsForeground && !quickPopupShown) {
      const n = new Notification({
        title: multi && account ? `${title} · ${account.name}` : title,
        body,
        silent: true, // o som sai pelo modulo de sons, para permitir som por contato
        icon: path.join(__dirname, '..', '..', 'assets', 'icon.png')
      });
      n.on('click', () => {
        windows.showMain();
        if (payload.accountId && payload.accountId !== store.get('activeAccount')) {
          windows.switchAccount(payload.accountId);
        }
        // Direto na view da conta que recebeu, e nao na "ativa": trocar de
        // conta e assincrono e o alvo mudava no meio do caminho.
        if (payload.chatId) {
          const target = payload.accountId || store.get('activeAccount');
          let wc = null;
          windows.eachView((view, id) => { if (id === target) wc = view; });
          if (wc) wc.send('wa:open-chat', payload.chatId);
        }
      });
      n.show();
    }

    const soundPayload = {
      chatId: payload.chatId, chatIds: payload.soundChatIds,
      isGroup: !!payload.isGroup, keyword
    };
    // O aviso normal usa notification.wav; quando o card de resposta rapida
    // foi realmente exibido, ele usa popup.wav. Grupos usam pop.wav e sons
    // configurados por contato/grupo mantem prioridade sobre os padroes.
    if (quickPopupShown) sounds.playPopup(soundPayload);
    else sounds.play(soundPayload);

  });

  ipcMain.on('wa:ready', (_e, { accountId, ready }) => {
    const before = windows.isReady(accountId);
    // Conectou: a conta deixa de ser "pendente" e o aviso de cancelar some.
    const pending = store.get('pendingAccount', null);
    if (ready && pending && pending.id === accountId) {
      store.set('pendingAccount', null);
      windows.pushSettings();
    }
    windows.setReady(accountId, ready);
    if (before !== !!ready) console.log(`[WA X] conta ${accountId}: ${ready ? 'conectada' : 'desconectada'}`);
    if (ready) scheduler.tick();
  });

  // A interface do WhatsApp terminou de montar: pode sair de tras do splash.
  ipcMain.on('wa:chat-seen', (_e, { accountId, chatId }) => require('./quickreply').dismissChat(accountId, chatId));

  ipcMain.on('wa:ui-ready', (_e, { accountId }) => windows.revealAccount(accountId));

  /** Foto/numero da conta, usados para identificar a origem dos avisos. */
  ipcMain.on('wa:profile', (_e, { accountId, avatar, phone }) => {
    const accounts = store.get('accounts', []);
    const acc = accounts.find((a) => a.id === accountId);
    if (!acc) return;
    let changed = false;
    if (avatar && acc.avatar !== avatar) { acc.avatar = avatar; changed = true; }
    if (phone && acc.phone !== phone) { acc.phone = phone; changed = true; }
    if (!changed) return;
    store.set('accounts', accounts);
    broadcastAccounts(accounts);
  });

  ipcMain.on('wa:badge', (_e, { accountId, count }) => {
    const accounts = store.get('accounts', []);
    const acc = accounts.find((a) => a.id === accountId);
    if (acc) { acc.badge = count; store.set('accounts', accounts); }
    broadcastAccounts(accounts);
    const total = accounts.reduce((s2, a) => s2 + (a.badge || 0), 0);
    updateTaskbarBadge(total, windows);
    require('./tray').updateBadge(total);
  });

  // O shell devolve o PNG desenhado; viramos overlay do icone na barra de tarefas
  ipcMain.on('badge:image', (_e, { count, dataUrl }) => {
    try {
      const w = windows.getMain();
      if (!w || w.isDestroyed()) return;
      const img = nativeImage.createFromDataURL(dataUrl);
      w.setOverlayIcon(img, t('dynamic.unreadMessages', { count }));
    } catch (err) {
      console.warn('[badge]', err.message);
    }
  });

  ipcMain.on('wa:job-result', (_e, { dispatchId, ok: success, error }) => {
    scheduler.resolveJob(dispatchId, { ok: success, error });
  });

  ipcMain.on('wa:toast', (_e, msg) => windows.sendToShell('wa:toast', msg));
  ipcMain.on('clipboard:write', (_e, text) => clipboard.writeText(String(text || '')));
  ipcMain.handle('clipboard:read', () => ok(clipboard.readText()));

  ipcMain.handle('app:relaunch', () => { app.relaunch(); app.exit(0); return ok(true); });
  ipcMain.handle('app:quit', () => { app.isQuittingApp = true; app.quit(); return ok(true); });
}

/**
 * Contador no icone da barra de tarefas.
 * Windows usa overlay icon (precisa de uma imagem, que o shell desenha em
 * canvas); Linux/macOS usam o contador nativo do dock.
 */
let lastTaskbarBadge = -1;

function updateTaskbarBadge(total, windows) {
  if (total === lastTaskbarBadge) return;
  try {
    const w = windows.getMain();
    if (!w || w.isDestroyed()) return;
    // Se o shell ainda esta carregando, o pedido de desenho se perde:
    // nao marcamos como aplicado para tentar de novo no proximo ciclo.
    if (w.webContents.isLoading()) return;
    lastTaskbarBadge = total;

    if (process.platform === 'win32') {
      if (!total) w.setOverlayIcon(null, '');
      else w.webContents.send('badge:draw', { count: total });
    } else {
      app.setBadgeCount(total);
    }
  } catch (err) {
    console.warn('[badge]', err.message);
  }
}

/** Mantem a barra de contas do WhatsApp e as janelas em sincronia. */
function broadcastAccounts(accounts) {
  const w = require('./windows');
  w.sendToShell('wa:accounts', accounts);
  w.broadcastToViews('wa:accounts', accounts);
  const s = w.getSettingsWin();
  if (s && !s.isDestroyed()) s.webContents.send('wa:accounts', accounts);
}

function applySideEffects(partial, { store, windows }) {
  if ('alwaysOnTop' in partial) {
    const w = windows.getMain();
    if (w) w.setAlwaysOnTop(!!partial.alwaysOnTop);
  }
  if ('theme' in partial) {
    nativeTheme.themeSource = partial.theme === 'light' ? 'light' : (partial.theme === 'system' ? 'system' : 'dark');
  }
  if ('zoomFactor' in partial) windows.applyZoom();
  if ('autoLaunch' in partial) require('./autolaunch').sync(store);
  if ('spellcheckLanguages' in partial || 'spellcheck' in partial) {
    const { session } = require('electron');
    for (const acc of store.get('accounts', [])) {
      try {
        session.fromPartition(`persist:wa-${acc.id}`)
          .setSpellCheckerLanguages((store.get('settings.spellcheckLanguages', []).length
            ? store.get('settings.spellcheckLanguages', [])
            : [require('../shared/i18n').getLocale()]).filter(Boolean));
      } catch (_) {}
    }
  }
}

function broadcastSettingsToWindows(settings) {
  for (const w of BrowserWindow.getAllWindows()) {
    try { w.webContents.send('wa:settings', { settings }); } catch (_) {}
  }
}

module.exports = { register };
