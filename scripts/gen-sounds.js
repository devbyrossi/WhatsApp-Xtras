/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Sintetiza os sons de notificacao embutidos em WAV PCM 16 bits.
 * Sem dependencias; nao sobrescreve arquivos existentes.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'assets', 'sounds');
const RATE = 44100;

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8);
  head.write('fmt ', 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);   // PCM
  head.writeUInt16LE(1, 22);   // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** Nota com envelope suave (ataque curto, decaimento exponencial). */
function note(buf, startSec, durSec, freq, gain, harmonic) {
  const s0 = Math.floor(startSec * RATE);
  const n = Math.floor(durSec * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.006);
    const decay = Math.exp(-t * (3.2 / durSec));
    const env = attack * decay;
    let v = Math.sin(2 * Math.PI * freq * t);
    if (harmonic) v += 0.32 * Math.sin(2 * Math.PI * freq * 2 * t) + 0.12 * Math.sin(2 * Math.PI * freq * 3 * t);
    const idx = s0 + i;
    if (idx < buf.length) buf[idx] += v * gain * env;
  }
}

function make(seconds, fn) {
  const buf = new Float32Array(Math.floor(seconds * RATE));
  fn(buf);
  // normaliza para -3 dBFS
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak > 0) { const g = 0.7 / peak; for (let i = 0; i < buf.length; i++) buf[i] *= g; }
  return wav(buf);
}

const PRESETS = {
  // Dois toques ascendentes, discreto
  ping: () => make(0.85, (b) => { note(b, 0, 0.34, 880, 0.9, true); note(b, 0.13, 0.55, 1318.5, 0.75, true); }),
  // Clique curto e grave
  pop: () => make(0.35, (b) => { note(b, 0, 0.16, 420, 1, false); note(b, 0.04, 0.22, 630, 0.5, false); }),
  // Acorde de tres notas, mais melodico
  chime: () => make(1.5, (b) => {
    note(b, 0, 0.9, 659.25, 0.8, true);
    note(b, 0.16, 0.9, 830.6, 0.7, true);
    note(b, 0.32, 1.1, 987.77, 0.65, true);
  }),
  // Repetido e insistente, para palavras-chave
  alert: () => make(1.15, (b) => {
    for (let k = 0; k < 3; k++) note(b, k * 0.26, 0.2, 1046.5, 0.9, false);
    note(b, 0.78, 0.45, 1396.9, 0.8, true);
  }),
  // Grave e suave, quase um "toc"
  soft: () => make(0.7, (b) => { note(b, 0, 0.6, 293.66, 0.9, true); note(b, 0.02, 0.5, 440, 0.35, false); })
};

try {
  fs.mkdirSync(DIR, { recursive: true });
  for (const name of Object.keys(PRESETS)) {
    const file = path.join(DIR, name + '.wav');
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, PRESETS[name]());
    console.log('[sounds] gerado', name + '.wav');
  }
} catch (err) {
  console.warn('[sounds] falha:', err.message);
}
