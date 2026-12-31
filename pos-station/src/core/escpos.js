'use strict';
/**
 * ESC/POS for network thermal printers: the ticket arrives as a picture, so any font and any language (Malayalam too) prints the
 * same on every printer. Pure functions, no hardware.
 */

/** Printable dots across the roll: 58 mm = 384 dots, 80 mm = 576 dots (203 dpi printers). */
const DOTS = { 58: 384, 80: 576 };
const dotsFor = (paperMm) => (Number(paperMm) === 80 ? DOTS[80] : DOTS[58]);

const INIT = Buffer.from([0x1b, 0x40]);
const CUT = Buffer.from([0x1d, 0x56, 0x42, 0x00]);          // feed to the cutter, then a partial cut
const DRAWER = Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]);  // open the cash drawer on pin 2
const BAND = 255;                                            // raster rows per command (some printers choke on very tall ones)

/**
 * @param bitmap { width, height, data } pixels as BGRA (Electron) or RGBA, 4 bytes each
 * @returns a width x height array of 1 (ink) and 0 (paper); transparent counts as paper
 */
function toMonochrome({ width, height, data }, { threshold = 140 } = {}) {
  const rows = [];
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(width);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3] / 255;
      const lum = (0.299 * data[i + 2] + 0.587 * data[i + 1] + 0.114 * data[i]) * alpha + 255 * (1 - alpha);
      row[x] = lum < threshold ? 1 : 0;
    }
    rows.push(row);
  }
  return rows;
}

/** GS v 0: one band of rows as raster bytes (the left-most dot is the top bit). */
function rasterBand(rows) {
  const width = rows[0].length;
  const bytesPerRow = Math.ceil(width / 8);
  const out = Buffer.alloc(8 + bytesPerRow * rows.length);
  out.set([0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, rows.length & 0xff, rows.length >> 8], 0);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) if (row[x]) out[8 + y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
  });
  return out;
}

/** The bytes that print one ticket picture: init, the picture, a little paper, then the cut. */
function encodeTicket(bitmap, { cut = true, drawer = false, feedLines = 3, copies = 1 } = {}) {
  const mono = toMonochrome(bitmap);
  const parts = [];
  for (let c = 0; c < Math.max(1, copies); c++) {
    parts.push(INIT);
    for (let y = 0; y < mono.length; y += BAND) parts.push(rasterBand(mono.slice(y, y + BAND)));
    parts.push(Buffer.from('\n'.repeat(Math.max(0, feedLines))));
    if (cut) parts.push(CUT);
  }
  if (drawer) parts.push(DRAWER);
  return Buffer.concat(parts);
}

module.exports = { DOTS, dotsFor, toMonochrome, rasterBand, encodeTicket, INIT, CUT, DRAWER };
