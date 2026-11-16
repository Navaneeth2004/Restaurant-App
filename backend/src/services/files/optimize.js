'use strict';
/** Every uploaded picture is shrunk and re-saved as WebP, so a restaurant's photos stay small whatever the camera produced. */
const sharp = require('sharp');
const { HttpError } = require('../../lib/http');

/** Pictures larger than this (pixels, wide or tall) are refused: a phone camera is about 4000. */
const MAX_INPUT_SIDE = 6000;
const PRESETS = {
  item: { side: 1024, quality: 78 },     // menu photos
  logo: { side: 512, quality: 85 },
  shot: { side: 1280, quality: 70 },     // ticket screenshots
};

/** @returns Buffer (WebP). Throws HttpError 400 for a file that is not a picture or is too large in pixels. */
async function optimize(buffer, preset) {
  const { side, quality } = PRESETS[preset];
  try {
    const meta = await sharp(buffer).metadata();
    if (Math.max(meta.width || 0, meta.height || 0) > MAX_INPUT_SIDE) {
      throw new HttpError(400, `That picture is too large (more than ${MAX_INPUT_SIDE} pixels wide or tall). Please make it smaller first.`);
    }
    return await sharp(buffer, { limitInputPixels: MAX_INPUT_SIDE * MAX_INPUT_SIDE })
      .rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'That file is not a valid picture.');
  }
}

module.exports = { optimize, PRESETS, MAX_INPUT_SIDE };
