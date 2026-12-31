'use strict';
/** Printing one ticket or bill: on a Windows printer, or as a picture sent to a network printer. */
const { printerFor, jobKey } = require('../core/config');
const { dotsFor, encodeTicket } = require('../core/escpos');
const { sendRaw } = require('../core/net-printer');
const render = require('../render');
const ctx = require('./ctx');
const { unlockKey } = require('./secure');

async function printPage(html, paperMm, printer) {
  if (printer.mode === 'network') {
    const bitmap = await render.toBitmap(html, dotsFor(paperMm), paperMm);
    const data = encodeTicket(bitmap, { cut: printer.cut, drawer: printer.drawer, copies: printer.copies });
    return sendRaw({ host: printer.host.trim(), port: Number(printer.port) || 9100, data });
  }
  if (!printer.name) throw new Error('No printer is chosen for this kitchen.');
  return render.toWindowsPrinter(html, paperMm, printer.name, printer.copies);
}

/** A customer bill: the app's bill page is opened with this helper's own key and printed. */
async function printBill(job, printer) {
  const url = `${ctx.cfg.serverUrl}${job.page}`;
  const key = unlockKey(ctx.cfg.deviceKey);
  if (printer.mode === 'network') {
    const bitmap = await render.billToBitmap(url, key, dotsFor(job.paper_mm), job.paper_mm);
    const data = encodeTicket(bitmap, { cut: printer.cut, drawer: printer.drawer, copies: printer.copies });
    return sendRaw({ host: printer.host.trim(), port: Number(printer.port) || 9100, data });
  }
  if (!printer.name) throw new Error('No printer is chosen for customer bills.');
  return render.billToWindowsPrinter(url, key, job.paper_mm, printer.name, printer.copies);
}

async function printJob(job) {
  const printer = printerFor(ctx.cfg, jobKey(job));
  if (!printer) throw new Error(job.kind === 'bill' ? 'No printer is chosen for customer bills in the Print Helper.' : 'No printer is chosen for this kitchen in the Print Helper.');
  if (job.kind === 'bill') await printBill(job, printer);
  else await printPage(job.html, job.paper_mm, printer);
}

module.exports = { printPage, printBill, printJob };
