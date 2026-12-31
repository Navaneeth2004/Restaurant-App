'use strict';
/** Talks to the POS server as a paired print helper. Plain fetch, no Electron, so it can be tested on its own. */

class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code || null; }
}

/** An address on the restaurant's own network: a number like 192.168.1.5, a short name (restaurant), or restaurant.local. It cannot have https. */
const onOwnNetwork = (host) => !host.includes('.') || /\.(local|lan|home|internal)$/i.test(host)
  || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);

/** "pos.example.com" -> "https://pos.example.com"; an address on the restaurant's own network is http. */
function normalizeServerUrl(input) {
  let text = String(input || '').trim().replace(/\/+$/, '');
  if (!text) throw new Error('Type the address of your POS, for example https://pos.example.com');
  if (!/^https?:\/\//i.test(text)) text = `${onOwnNetwork(text.split(/[/:]/)[0]) ? 'http' : 'https'}://${text}`;
  let url;
  try { url = new URL(text); } catch { throw new Error('That address does not look right.'); }
  if (url.protocol === 'http:' && !onOwnNetwork(url.hostname)) throw new Error('Use https:// for an address on the internet.');
  return url.origin;
}

async function send(fetchImpl, url, { method = 'GET', key, body, timeoutMs = 15000 } = {}) {
  const headers = { accept: 'application/json' };
  if (key) headers.cookie = `pos_device=${key}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let res;
  try {
    res = await fetchImpl(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new ApiError(0, 'Cannot reach the server. Check the internet connection.', 'offline');
  }
  let data = null;
  try { data = await res.json(); } catch { /* an empty or non-JSON answer */ }
  if (!res.ok) throw new ApiError(res.status, (data && data.error) || `The server answered ${res.status}`, data && data.code);
  return data;
}

/** Joins the restaurant with a code made in Admin → Restaurant. @returns { device_key, restaurant } */
async function pair({ serverUrl, code, deviceName, fetchImpl = fetch }) {
  const base = normalizeServerUrl(serverUrl);
  const data = await send(fetchImpl, `${base}/api/auth/device/pair-helper`, { method: 'POST', body: { code: String(code || '').replace(/\D/g, ''), device_name: deviceName } });
  return { serverUrl: base, deviceKey: data.device_key, restaurant: data.restaurant };
}

class Api {
  constructor({ serverUrl, deviceKey, fetchImpl = fetch }) { this.base = serverUrl; this.key = deviceKey; this.fetch = fetchImpl; }
  call(path, opts) { return send(this.fetch, `${this.base}/api/helper${path}`, { key: this.key, ...opts }); }
  config() { return this.call('/config'); }
  sample() { return this.call('/sample'); }
  /** A made-up bill for testing the bill printer: { page, paper_mm } for printBill. */
  sampleBill(paper) { return this.call(`/sample-bill?paper=${encodeURIComponent(paper)}`); }
  /** { available, version?, bytes? }: is there a newer helper on the server than `version`? */
  update(version) { return this.call(`/update?version=${encodeURIComponent(version)}`); }
  /** Saves the newest installer to `file` (a stream: it is large). */
  async downloadUpdate(file) {
    const fs = require('fs');
    const { Readable } = require('stream');
    const { pipeline } = require('stream/promises');
    const res = await this.fetch(`${this.base}/api/helper/update/file`, { headers: { cookie: `pos_device=${this.key}` }, signal: AbortSignal.timeout(10 * 60000) });
    if (!res.ok || !res.body) throw new ApiError(res.status, 'Could not download the update.');
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(file));
  }
  /** @param serves kitchen keys this helper prints for ('none' = the only kitchen), so tickets of other kitchens are left for others */
  jobs(serves) { return this.call(`/jobs${serves && serves.length ? `?serves=${encodeURIComponent(serves.join(','))}` : ''}`); }
  claim(id) { return this.call(`/jobs/${id}/claim`, { method: 'POST', body: {} }); }
  printed(id) { return this.call(`/jobs/${id}/printed`, { method: 'POST', body: {} }); }
  failed(id, error) { return this.call(`/jobs/${id}/failed`, { method: 'POST', body: { error: String(error || 'Printing failed').slice(0, 180) } }); }
}

module.exports = { Api, ApiError, pair, normalizeServerUrl };
