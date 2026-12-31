'use strict';
/**
 * A kitchen ticket as a small web page, for the print helper to draw and print. It follows the ticket the kitchen screen previews
 * (frontend styles/kot.css, KotTicket.tsx): black on white, big table name, one line per item. The time is filled in by the helper
 * computer's clock, so it shows local time without the server knowing the time zone.
 */
const LABEL = { new: 'NEW ORDER', added: 'ADD-ON', cancelled: 'CANCELLED', moved: 'TABLE CHANGE' };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function note(t) {
  if (t.kind === 'cancelled') return 'STOP MAKING THESE';
  if (t.kind === 'added') return t.fired ? 'FIRED: START NOW' : 'ONLY THE NEW ITEMS';
  if (t.kind === 'moved') return `${t.mode === 'merge' ? 'MERGED' : 'MOVED'}: ${t.from ?? ''} > ${t.table}`;
  return '';
}

const CSS = `
html, body { margin: 0; padding: 0; background: #fff; overflow: hidden; }
.kot-ticket { background: #fff; color: #000; width: 58mm; box-sizing: border-box; padding: 2mm 3mm 6mm; margin: 0;
  font-family: Consolas, 'Lucida Console', 'Nirmala UI', Menlo, 'Courier New', monospace; font-weight: 700; font-size: 13px; line-height: 1.3; }
.kot-ticket[data-paper="80"] { width: 80mm; font-size: 15px; }
.kot-ticket p, .kot-ticket ul { margin: 0; padding: 0; list-style: none; }
.kot-banner { text-align: center; font-size: 1.15em; letter-spacing: 0.08em; padding: 1mm 0; border-top: 2px solid #000; border-bottom: 2px solid #000; }
.kot-ticket[data-kind="cancelled"] .kot-banner { background: #000; color: #fff; }
.kot-duplicate { text-align: center; margin-top: 1mm; }
.kot-table { text-align: center; font-size: 2.1em; line-height: 1.15; padding: 2mm 0 1mm; word-break: break-word; }
.kot-note { text-align: center; margin-bottom: 1mm; }
.kot-time { text-align: center; padding-bottom: 2mm; border-bottom: 1px dashed #000; }
.kot-items { padding-top: 2mm; }
.kot-item { display: grid; grid-template-columns: auto 1fr; column-gap: 2mm; padding: 1mm 0; font-size: 1.25em; break-inside: avoid; }
.kot-qty { white-space: nowrap; }
.kot-name { word-break: break-word; }
.kot-item-note { grid-column: 2; font-size: 0.85em; }
.kot-ticket[data-kind="cancelled"] .kot-name { text-decoration: line-through; }
`;

/** @param ticket the saved ticket (payload of a print job)  @param paperMm 58 or 80  @returns a complete HTML page */
function ticketHtml(ticket, { paperMm = 58, duplicate = false } = {}) {
  const paper = Number(paperMm) === 80 ? '80' : '58';
  const items = (ticket.items || []).map(i => `<li class="kot-item"><span class="kot-qty">${esc(i.quantity)} x</span><span class="kot-name">${esc(i.name)}</span>${i.note ? `<span class="kot-item-note">** ${esc(i.note)}</span>` : ''}</li>`).join('');
  const n = note(ticket);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<div class="kot-ticket" data-paper="${paper}" data-kind="${esc(ticket.kind)}">
<p class="kot-banner">${esc(LABEL[ticket.kind] || String(ticket.kind).toUpperCase())}</p>
${duplicate ? '<p class="kot-duplicate">*** DUPLICATE ***</p>' : ''}
<p class="kot-table">${esc(ticket.parcel ? `PARCEL ${ticket.table}` : ticket.table)}</p>
${n ? `<p class="kot-note">${esc(n)}</p>` : ''}
<p class="kot-time" data-at="${esc(ticket.at)}"></p>
<ul class="kot-items">${items}</ul>
</div>
<script>(function(){var e=document.querySelector('.kot-time');var d=new Date(e.getAttribute('data-at'));if(!isNaN(d))e.textContent=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});})();</script>
</body></html>`;
}

module.exports = { ticketHtml, LABEL };
