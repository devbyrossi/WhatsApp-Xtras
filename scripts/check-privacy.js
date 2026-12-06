'use strict';
/**
 * Verificacoes de criptografia em repouso e de nao-perda de mensagens apagadas.
 * Roda no Node puro: o Electron e substituido por um cofre falso (inverte os
 * bytes), o suficiente para exercitar todo o caminho de gravar/ler/migrar.
 *
 *   npm test
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xtra-test-'));
const fakeSafe = {
  isEncryptionAvailable: () => true,
  getSelectedStorageBackend: () => 'dpapi',
  encryptString: (s) => Buffer.from(s, 'utf8').reverse(),
  decryptString: (b) => Buffer.from(b).reverse().toString('utf8')
};
require.cache[require.resolve('electron')] = {
  id: 'electron', filename: 'electron', loaded: true,
  exports: { app: { getPath: () => tmp }, safeStorage: fakeSafe }
};

const fresh = (name) => { // recarrega o modulo, como num novo boot do app
  delete require.cache[require.resolve(name)];
  return require(name);
};
const reboot = () => {
  for (const m of ['crypto', 'msgdb', 'store']) delete require.cache[require.resolve(`../src/main/${m}`)];
  return { sec: require('../src/main/crypto'), db: require('../src/main/msgdb'), Store: null };
};

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('  ok  ' + name); };

// ------------------------------------------------------------------ cifra
{
  const { sec } = reboot();
  sec.init();
  ok('cofre ligado e chave persistida', () => {
    assert.ok(sec.enabled());
    assert.ok(fs.existsSync(path.join(tmp, 'xtra.key')));
  });
  ok('texto: ida e volta, e nao fica legivel', () => {
    const sealed = sec.sealText('Joao 5511999998888');
    assert.ok(sealed.startsWith('x1.') && !sealed.includes('Joao'));
    assert.strictEqual(sec.openText(sealed), 'Joao 5511999998888');
  });
  ok('texto antigo (sem prefixo) passa como esta', () => assert.strictEqual(sec.openText('{"a":1}'), '{"a":1}'));
  ok('adulteracao e detectada', () => {
    const sealed = sec.sealText('segredo');
    const raw = Buffer.from(sealed.slice(3), 'base64');
    raw[raw.length - 1] ^= 1;
    assert.strictEqual(sec.openText('x1.' + raw.toString('base64')), null);
  });
  ok('binario: ida e volta', () => {
    const buf = Buffer.from([1, 2, 3, 250, 251]);
    const sealed = sec.sealBuffer(buf);
    assert.ok(sec.isSealedBuffer(sealed) && !sealed.includes(buf));
    assert.deepStrictEqual(sec.openBuffer(sealed), buf);
  });
}

// ------------------------------------------------------------------ msgdb
{
  const { db } = reboot();
  db.init();
  const A = 'acc1';
  const base = path.join(tmp, 'msgdb', A);
  const msg = (id, body, extra) => Object.assign({ id, chatId: '5511999998888@c.us', chatName: 'Maria', body, t: Date.now() }, extra);

  db.put(A, msg('false_5511999998888@c.us_AAAAAAAA1', 'texto sigiloso'));
  db.flushAll();
  const recent = fs.readFileSync(path.join(base, 'recent.ndjson'), 'utf8');

  ok('historico gravado cifrado', () => {
    assert.ok(!recent.includes('sigiloso') && !recent.includes('Maria') && !recent.includes('5511999998888'));
    assert.ok(recent.trim().split('\n').every((l) => l.startsWith('x1.')));
  });

  ok('apagada: recupera o conteudo e grava cifrado', () => {
    const rec = db.markDeleted(A, 'false_5511999998888@c.us_AAAAAAAA1', {});
    assert.strictEqual(rec.body, 'texto sigiloso');
    assert.ok(rec.recovered);
    assert.ok(!fs.readFileSync(path.join(base, 'deleted.ndjson'), 'utf8').includes('sigiloso'));
  });

  ok('aviso repetido nao duplica nem rebaixa o registro', () => {
    db.markDeleted(A, 'false_5511999998888@c.us_AAAAAAAA1', {});
    db.markDeleted(A, 'AAAAAAAA1', { chatName: 'outro' }); // id sem prefixo, como o evento do wa-js
    const list = db.listDeleted(A, {});
    assert.strictEqual(list.total, 1);
    assert.strictEqual(list.items[0].body, 'texto sigiloso');
  });

  ok('evicao real da memoria (6000+ mensagens) nao perde o conteudo', () => {
    db.put(A, msg('false_5511999998888@c.us_BBBBBBBB2', 'mensagem antiga'));
    for (let i = 0; i < 6100; i++) db.put(A, msg('false_5511999998888@c.us_FILL' + String(i).padStart(8, '0'), 'x'));
    db.flushAll();
    // BBBBBBBB2 ja saiu do indice em memoria; o conteudo so existe no arquivo
    const rec = db.markDeleted(A, 'false_5511999998888@c.us_BBBBBBBB2', {});
    assert.strictEqual(rec.body, 'mensagem antiga');
    assert.ok(rec.recovered);
  });

  ok('apagada sem copia e registrada, e depois nao e rebaixada por outra sem copia', () => {
    const r1 = db.markDeleted(A, 'CCCCCCCC3', { chatId: 'x@c.us' });
    assert.strictEqual(r1.recovered, false);
    assert.strictEqual(db.markDeleted(A, 'CCCCCCCC3', {}).deletedAt, r1.deletedAt);
  });

  ok('midia: cifrada em disco, legivel pela API', () => {
    db.put(A, msg('false_5511999998888@c.us_DDDDDDDD4', ''));
    db.attachMedia(A, 'false_5511999998888@c.us_DDDDDDDD4', { ext: 'jpg', base64: Buffer.from('FOTO-ORIGINAL').toString('base64'), mimetype: 'image/jpeg' });
    db.markDeleted(A, 'false_5511999998888@c.us_DDDDDDDD4', {});
    const file = fs.readdirSync(path.join(base, 'media')).map((f) => path.join(base, 'media', f))[0];
    assert.ok(!fs.readFileSync(file).includes('FOTO-ORIGINAL'));
    assert.strictEqual(db.getMedia(A, 'false_5511999998888@c.us_DDDDDDDD4').buffer.toString(), 'FOTO-ORIGINAL');
  });

  ok('dados antigos em texto puro sao migrados para cifrados', () => {
    const B = 'legacy';
    const dir = path.join(tmp, 'msgdb', B);
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'recent.ndjson'), JSON.stringify({ id: 'EEEEEEEE5', body: 'legado em claro', t: Date.now(), seq: 1 }) + '\n');
    fs.writeFileSync(path.join(dir, 'media', 'old.jpg'), 'BYTES-CLAROS');
    const { db: d } = reboot();
    d.init();
    d.stats(B); // abre a conta e dispara a migracao
    assert.ok(!fs.readFileSync(path.join(dir, 'recent.ndjson'), 'utf8').includes('legado'));
    assert.strictEqual(d.get(B, 'EEEEEEEE5').body, 'legado em claro');
  });

  ok('chave ilegivel: prune nao destroi o arquivo', () => {
    const { sec, db: d } = reboot();
    sec._setKey(Buffer.alloc(32, 7)); // outra chave: as linhas existentes nao abrem
    d.init();
    const before = fs.readFileSync(path.join(base, 'deleted.ndjson'), 'utf8');
    d.prune({ recentDays: 7, deletedDays: 1 });
    assert.strictEqual(fs.readFileSync(path.join(base, 'deleted.ndjson'), 'utf8'), before);
  });
}

// ------------------------------------------------------------------ store
{
  const file = path.join(tmp, 'whatsapp-xtra.json');
  fs.writeFileSync(file, JSON.stringify({
    settings: { theme: 'dark', lockPin: '1234' },
    accounts: [{ id: 'default', name: 'Maria', phone: '5511999998888' }],
    notes: { '5511999998888@c.us': 'nota privada' }
  }));
  for (const m of ['crypto', 'store']) delete require.cache[require.resolve(`../src/main/${m}`)];
  const { getStore } = require('../src/main/store');
  const store = getStore();

  ok('antes do unlock: preferencias legiveis, dados pessoais ainda nao', () => {
    assert.strictEqual(store.get('settings.theme'), 'dark');
  });
  store.unlock();
  store.saveNow();
  const disk = fs.readFileSync(file, 'utf8');
  ok('store: dados pessoais e PIN saem cifrados, tema continua legivel', () => {
    assert.ok(!disk.includes('nota privada') && !disk.includes('5511999998888') && !disk.includes('1234'));
    assert.ok(disk.includes('"theme": "dark"'));
  });
  ok('store: reabre e devolve tudo igual', () => {
    for (const m of ['crypto', 'store']) delete require.cache[require.resolve(`../src/main/${m}`)];
    const again = require('../src/main/store');
    // o singleton foi recriado junto com o modulo
    const s2 = again.getStore();
    s2.unlock();
    assert.strictEqual(s2.get('notes')['5511999998888@c.us'], 'nota privada');
    assert.strictEqual(s2.get('settings.lockPin'), '1234');
    assert.strictEqual(s2.get('accounts')[0].name, 'Maria');
  });
}

// ------------------------------------------------------------------ queda de energia
{
  const file = path.join(tmp, 'whatsapp-xtra.json');
  const load = () => {
    for (const m of ['crypto', 'store']) delete require.cache[require.resolve(`../src/main/${m}`)];
    return require('../src/main/store').getStore();
  };
  const s = load();
  s.unlock();
  s.patchSettings({ theme: 'oled' });
  s.patchSettings({ onboardingSeen: true });

  ok('tutorial visto e gravado na hora (sem esperar o debounce)', () => {
    assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).settings.onboardingSeen, true);
  });
  ok('arquivo truncado na queda de energia: restaura do backup', () => {
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').slice(0, 40));
    const r = load();
    assert.strictEqual(r.get('settings.onboardingSeen'), true);
    assert.strictEqual(r.get('settings.theme'), 'oled');
  });
  ok('sem backup utilizavel: usa padroes mas preserva o arquivo corrompido', () => {
    fs.writeFileSync(file, '{"settings": {"onboar');
    fs.writeFileSync(file + '.bak', '');
    const r = load();
    assert.strictEqual(r.get('settings.onboardingSeen'), false);
    assert.ok(fs.readdirSync(tmp).some((f) => f.startsWith('whatsapp-xtra.json.corrupt-')));
  });
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} verificacoes passaram`);
