/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Criptografia em repouso dos dados que o Xtra grava no disco (historico de
 * mensagens, midias, agendamentos, notas...). AES-256-GCM com uma chave
 * aleatoria de 32 bytes; a chave fica em `userData/xtra.key`, protegida pelo
 * cofre do sistema (DPAPI no Windows, Keychain no macOS, libsecret no Linux)
 * via `safeStorage`. Sem o login do usuario do SO, os arquivos nao abrem.
 *
 * Formatos (todos distinguiveis do texto/binario puro, o que permite migrar
 * dados antigos sem marcador de versao):
 *   texto    "x1." + base64(iv | tag | cifrado)
 *   binario  "XTRAENC1" + iv | tag | cifrado
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const electron = require('electron');

const TEXT_PREFIX = 'x1.';
const MAGIC = Buffer.from('XTRAENC1');
const IV_LEN = 12;
const TAG_LEN = 16;

let key = null;
let state = 'unset'; // unset | on | off | broken

// ------------------------------------------------------------ nucleo (sem Electron)
function seal(buf, k) {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv('aes-256-gcm', k, iv);
  const body = Buffer.concat([cipher.update(buf), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

function open(buf, k) {
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const decipher = crypto.createDecipheriv('aes-256-gcm', k, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(buf.subarray(IV_LEN + TAG_LEN)), decipher.final()]);
}

// ------------------------------------------------------------ chave
function usable() {
  const { safeStorage } = electron;
  try {
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) return false;
    // Linux sem chaveiro cai em "basic_text": cifra com senha fixa, nao protege.
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') return false;
    return true;
  } catch (_) { return false; }
}

function keyFile() {
  return path.join(electron.app.getPath('userData'), 'xtra.key');
}

/** Carrega (ou cria) a chave. So depois do `ready`: o cofre exige. */
function init() {
  if (state === 'on' || state === 'broken') return state === 'on';
  if (!usable()) {
    state = 'off';
    console.warn('[crypto] cofre do sistema indisponivel: dados gravados SEM criptografia');
    return false;
  }
  const file = keyFile();
  try {
    if (fs.existsSync(file)) {
      key = Buffer.from(electron.safeStorage.decryptString(fs.readFileSync(file)), 'hex');
      if (key.length !== 32) throw new Error('chave com tamanho invalido');
    } else {
      key = crypto.randomBytes(32);
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, electron.safeStorage.encryptString(key.toString('hex')));
      fs.renameSync(tmp, file);
    }
    state = 'on';
  } catch (err) {
    // Chave existe mas nao abre (ex.: perfil do Windows recriado). Nunca geramos
    // outra por cima: seria apagar de vez o acesso ao que ja foi cifrado.
    key = null;
    state = 'broken';
    console.error('[crypto] chave ilegivel, dados cifrados nao podem ser lidos:', err.message);
  }
  return state === 'on';
}

// ------------------------------------------------------------ API
const enabled = () => state === 'on';
const status = () => ({ state, encrypted: state === 'on' });

/** Texto -> "x1.<base64>"; sem cofre, devolve o proprio texto. */
function sealText(text) {
  if (state !== 'on') return text;
  return TEXT_PREFIX + seal(Buffer.from(String(text), 'utf8'), key).toString('base64');
}

/** Inverso de sealText. Texto sem prefixo (dado antigo) passa como esta.
 *  Devolve null se estiver cifrado e nao der para abrir. */
function openText(text) {
  if (!text.startsWith(TEXT_PREFIX)) return text;
  if (!key) return null;
  try { return open(Buffer.from(text.slice(TEXT_PREFIX.length), 'base64'), key).toString('utf8'); }
  catch (_) { return null; }
}

function sealBuffer(buf) {
  if (state !== 'on') return buf;
  return Buffer.concat([MAGIC, seal(buf, key)]);
}

function openBuffer(buf) {
  if (buf.length < MAGIC.length || !buf.subarray(0, MAGIC.length).equals(MAGIC)) return buf;
  if (!key) return null;
  try { return open(buf.subarray(MAGIC.length), key); } catch (_) { return null; }
}

const isSealedText = (text) => text.startsWith(TEXT_PREFIX);
const isSealedBuffer = (buf) => buf.length >= MAGIC.length && buf.subarray(0, MAGIC.length).equals(MAGIC);

/**
 * Escrita atomica e duravel. O rename sozinho nao basta: sem o fsync, uma
 * queda de energia pode deixar o NTFS com o arquivo novo vazio (o nome ja
 * trocou, os dados ainda estavam no cache).
 */
function writeFileAtomic(file, data) {
  const tmp = file + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

module.exports = {
  init, enabled, status,
  sealText, openText, sealBuffer, openBuffer, isSealedText, isSealedBuffer,
  writeFileAtomic,
  // exposto para o teste: cifra pura, sem Electron
  _seal: seal, _open: open, _setKey(k) { key = k; state = k ? 'on' : 'off'; }
};
