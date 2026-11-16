'use strict';
/**
 * Passphrase encryption for export files (AES-256-GCM, key from scrypt; Node built-ins only).
 * Layout: "POSX" + version(1) + salt(16) + iv(12) + ciphertext + auth tag(16). The header is authenticated too.
 */
const crypto = require('crypto');
const { Transform } = require('stream');
const { promisify } = require('util');
const { fail } = require('./http');

const scrypt = promisify(crypto.scrypt);
const MAGIC = Buffer.from('POSX');
const VERSION = 1;
const HEADER_LEN = MAGIC.length + 1 + 16 + 12;
const TAG_LEN = 16;
const deriveKey = (passphrase, salt) => scrypt(String(passphrase), salt, 32);

const isEncrypted = (buffer) => buffer.length > HEADER_LEN + TAG_LEN && buffer.subarray(0, MAGIC.length).equals(MAGIC);

class EncryptStream extends Transform {
  constructor(key, header, iv) {
    super();
    this.cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    this.cipher.setAAD(header);
    this.push(header);
  }
  _transform(chunk, _enc, cb) { cb(null, this.cipher.update(chunk)); }
  _flush(cb) { this.push(this.cipher.final()); this.push(this.cipher.getAuthTag()); cb(); }
}

/** A stream that encrypts everything written into it (header first, tag last). */
async function encryptStream(passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const header = Buffer.concat([MAGIC, Buffer.from([VERSION]), salt, iv]);
  return new EncryptStream(await deriveKey(passphrase, salt), header, iv);
}

/** Returns the plain bytes; a file that is not encrypted is returned as it is. Throws 400 for a missing or wrong passphrase. */
async function decryptBuffer(buffer, passphrase) {
  if (!isEncrypted(buffer)) return buffer;
  if (!passphrase) fail(400, 'This file is encrypted. Enter its passphrase.');
  const header = buffer.subarray(0, HEADER_LEN);
  try {
    const key = await deriveKey(passphrase, header.subarray(MAGIC.length + 1, MAGIC.length + 17));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, header.subarray(MAGIC.length + 17));
    decipher.setAAD(header);
    decipher.setAuthTag(buffer.subarray(buffer.length - TAG_LEN));
    return Buffer.concat([decipher.update(buffer.subarray(HEADER_LEN, buffer.length - TAG_LEN)), decipher.final()]);
  } catch (_) { return fail(400, 'Wrong passphrase, or the file is damaged.'); }
}

module.exports = { isEncrypted, encryptStream, decryptBuffer };
