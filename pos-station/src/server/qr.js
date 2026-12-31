'use strict';
/** A QR code as a picture. It uses the server's own `qrcode` package, so the app carries no extra one. */
const path = require('path');

const dataUrl = (text, backendDir) => require(path.join(backendDir, 'node_modules', 'qrcode')).toDataURL(text, { margin: 1, width: 220 });

module.exports = { dataUrl };
