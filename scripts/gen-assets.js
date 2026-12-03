/**
 * WhatsApp Xtra
 * Copyright (c) 2026 Vinicius Rossi (https://github.com/devbyrossi)
 * Licensed under the MIT License. See LICENSE file for details.
 */
'use strict';
/**
 * Gera os icones PNG do app a partir do logo oficial, sem dependencias.
 *
 * A fonte e `assets/<LOGO>`: ele e decodificado, recortado na area realmente
 * pintada (a arte costuma vir com margem transparente sobrando) e reduzido
 * para cada tamanho. Assim trocar o logo e so substituir esse arquivo.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DIR = path.join(__dirname, '..', 'assets');
// Nomes aceitos para a arte de origem, na ordem de preferencia
const SOURCES = ['whatsapp xtras.png', 'whatsapp-xtra.png', 'logo.png'];

// --------------------------------------------------------------------------- PNG: escrita
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (crc ^ buf[i]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = c ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** pixels: Buffer RGBA de size*size*4 */
function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter none
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// --------------------------------------------------------------------------- PNG: leitura
/** Decodifica PNG 8 bits, RGB ou RGBA, nao entrelacado. Retorna {w,h,px RGBA}. */
function decodePng(buf) {
  if (buf.length < 8 || buf.slice(1, 4).toString('ascii') !== 'PNG') {
    throw new Error('arquivo nao e PNG');
  }
  let pos = 8;
  let w = 0, h = 0, depth = 0, ctype = 0;
  const idat = [];

  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.slice(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      ctype = data[9];
      if (data[12] !== 0) throw new Error('PNG entrelacado nao suportado');
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') break;
    pos += 12 + len;
  }

  if (depth !== 8 || (ctype !== 6 && ctype !== 2)) {
    throw new Error(`PNG nao suportado (depth=${depth}, colorType=${ctype}); exporte como RGBA 8 bits`);
  }

  const bpp = ctype === 6 ? 4 : 3;
  const stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(w * h * 4);

  let prev = Buffer.alloc(stride, 0);
  let rp = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[rp++];
    const line = Buffer.from(raw.slice(rp, rp + stride));
    rp += stride;

    // Desfaz o filtro da linha (spec PNG: None/Sub/Up/Average/Paeth)
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (filter === 1) v = (v + a) & 255;
      else if (filter === 2) v = (v + b) & 255;
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      line[i] = v;
    }
    prev = line;

    for (let x = 0; x < w; x++) {
      const s = x * bpp, d = (y * w + x) * 4;
      px[d] = line[s];
      px[d + 1] = line[s + 1];
      px[d + 2] = line[s + 2];
      px[d + 3] = bpp === 4 ? line[s + 3] : 255;
    }
  }
  return { w, h, px };
}

// --------------------------------------------------------------------------- redimensionamento
/** Area realmente pintada, para descartar a margem transparente da arte. */
function alphaBounds(img) {
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (img.px[(y * img.w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x0: 0, y0: 0, x1: img.w - 1, y1: img.h - 1 };
  return { x0, y0, x1, y1 };
}

/**
 * Encaixa a arte num quadrado `size`, preservando proporcao e centralizando.
 * Usa media de caixa em alfa pre-multiplicado: sem pre-multiplicar, os pixels
 * transparentes (que costumam ser pretos) escurecem as bordas ao reduzir.
 */
function fitSquare(img, size, margin) {
  const out = Buffer.alloc(size * size * 4, 0);
  const b = alphaBounds(img);
  const srcW = b.x1 - b.x0 + 1;
  const srcH = b.y1 - b.y0 + 1;

  const content = size * (1 - 2 * margin);
  const scale = content / Math.max(srcW, srcH);
  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));
  const offX = Math.round((size - dstW) / 2);
  const offY = Math.round((size - dstH) / 2);

  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = b.y0 + (dy * srcH) / dstH;
    const sy1 = b.y0 + ((dy + 1) * srcH) / dstH;
    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = b.x0 + (dx * srcW) / dstW;
      const sx1 = b.x0 + ((dx + 1) * srcW) / dstW;

      let r = 0, g = 0, bl = 0, al = 0, n = 0;
      for (let y = Math.floor(sy0); y < Math.max(Math.floor(sy0) + 1, Math.ceil(sy1)); y++) {
        if (y < 0 || y >= img.h) continue;
        for (let x = Math.floor(sx0); x < Math.max(Math.floor(sx0) + 1, Math.ceil(sx1)); x++) {
          if (x < 0 || x >= img.w) continue;
          const i = (y * img.w + x) * 4;
          const a = img.px[i + 3] / 255;
          r += img.px[i] * a;
          g += img.px[i + 1] * a;
          bl += img.px[i + 2] * a;
          al += a;
          n++;
        }
      }
      if (!n) continue;

      const aAvg = al / n;
      const d = ((dy + offY) * size + (dx + offX)) * 4;
      if (aAvg > 0) {
        out[d] = Math.round(r / n / aAvg);
        out[d + 1] = Math.round(g / n / aAvg);
        out[d + 2] = Math.round(bl / n / aAvg);
      }
      out[d + 3] = Math.round(aAvg * 255);
    }
  }
  return out;
}

/** Circulo vermelho no canto, para o icone de bandeja com nao lidas. */
function addBadge(px, size) {
  const br = size * 0.26, bx = size - br - size * 0.06, by = br + size * 0.06;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
      const a = Math.max(0, Math.min(1, br - d + 0.5));
      if (a <= 0) continue;
      const i = (y * size + x) * 4;
      const oa = px[i + 3] / 255;
      const outA = a + oa * (1 - a);
      const rgb = [241, 92, 109];
      for (let c = 0; c < 3; c++) {
        px[i + c] = Math.round((rgb[c] * a + px[i + c] * oa * (1 - a)) / outA);
      }
      px[i + 3] = Math.round(outA * 255);
    }
  }
  return px;
}

// --------------------------------------------------------------------------- main
function findSource() {
  for (const name of SOURCES) {
    const p = path.join(DIR, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

try {
  fs.mkdirSync(DIR, { recursive: true });
  const source = findSource();

  if (!source) {
    // Sem a arte de origem nao inventamos um logo diferente: melhor manter o
    // que ja existe e avisar do que gerar algo que nao e a marca.
    if (!fs.existsSync(path.join(DIR, 'icon.png'))) {
      console.warn(`[assets] logo nao encontrado (procurado: ${SOURCES.join(', ')} em assets/)`);
    }
  } else {
    const img = decodePng(fs.readFileSync(source));
    // Margem pequena no app; na bandeja o icone e minusculo e precisa de folga
    // menor ainda para nao virar um borrao.
    fs.writeFileSync(path.join(DIR, 'icon.png'), encodePng(512, fitSquare(img, 512, 0.02)));
    fs.writeFileSync(path.join(DIR, 'tray.png'), encodePng(64, fitSquare(img, 64, 0.01)));
    fs.writeFileSync(path.join(DIR, 'tray-badge.png'), encodePng(64, addBadge(fitSquare(img, 64, 0.01), 64)));
    console.log(`[assets] icones gerados a partir de ${path.basename(source)} (${img.w}x${img.h})`);
  }
} catch (err) {
  console.warn('[assets] falha ao gerar icones:', err.message);
}
