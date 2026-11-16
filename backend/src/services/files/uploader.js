'use strict';
/** multer that shrinks pictures into the CURRENT restaurant's folder, with friendly JSON errors and a per-restaurant quota. */
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const ctx = require('../../db/context');
const { HttpError } = require('../../lib/http');
const paths = require('./paths');
const { optimize } = require('./optimize');

/** multer finishes on another async tick; continue inside the request's tenant context. */
const resume = (req, next) => (req._ctx ? ctx.run(req._ctx, next) : next());

const uploadError = (err, what, maxMb) => (err instanceof HttpError ? err
  : new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? `${what} is too large (max ${maxMb} MB).` : err.message));

/** @param prefix 'item' or 'logo': the file name prefix AND the size preset (see optimize.js) */
function makeUploader(prefix, maxMb) {
  const m = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ok = paths.ALLOWED_MIME.has(file.mimetype) && paths.isAllowedName(file.originalname);
      ok ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG, WEBP or GIF images are allowed'));
    },
  });

  /** Shrinks the upload and saves it; `req.file.filename` then names the stored file (as the services expect). */
  async function store(req) {
    if (!req.file) return;
    paths.assertQuota(req.restaurantId);
    const data = await optimize(req.file.buffer, prefix);
    const name = paths.newName(prefix, '.webp');
    fs.writeFileSync(path.join(paths.uploadsDir(req.restaurantId), name), data);
    req.file.filename = name;
    req.file.size = data.length;
    delete req.file.buffer;
  }

  const single = (field) => ctx.wrap((req, res, next) => m.single(field)(req, res, (err) => {
    if (err) return next(uploadError(err, 'Image', maxMb));
    return store(req).then(() => resume(req, next), next);
  }));

  return { single };
}

/** In-memory upload (zip files). `accept(file)` decides whether the file type is allowed. */
function makeMemoryUploader(maxMb, accept, rejectMessage) {
  const m = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (req, file, cb) => (accept(file) ? cb(null, true) : cb(new HttpError(400, rejectMessage))),
  });
  const single = (field) => ctx.wrap((req, res, next) => m.single(field)(req, res, (err) => {
    if (!err) return resume(req, next);
    return next(uploadError(err, 'File', maxMb));
  }));
  return { single };
}

const isZip = (file) => /zip/.test(file.mimetype) || /\.zip$/i.test(file.originalname);

module.exports = { makeUploader, makeMemoryUploader, isZip };
