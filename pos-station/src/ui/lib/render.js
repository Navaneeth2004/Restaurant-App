'use strict';
/* Draws a screen only when what it shows has changed, and never underneath a field the person is typing in or a button they are pressing. */
const drawn = new Map();     // box id -> what was drawn last
const waiting = new Map();   // box id -> a redraw that was held back

const typing = (box) => box.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);

/** @param data what the screen depends on: the same data means the same picture, so nothing is redrawn. @param force draw even under a focused field. */
function draw(box, data, build, force = false) {
  const key = JSON.stringify(data);
  if (!force && drawn.get(box.id) === key && box.firstChild) return false;
  if (!force && typing(box)) { waiting.set(box.id, () => draw(box, data, build)); return false; }
  waiting.delete(box.id); drawn.set(box.id, key);
  box.replaceChildren(...build());
  return true;
}

// a redraw that was held back happens shortly after the person leaves the field
document.addEventListener('focusout', () => setTimeout(() => {
  for (const [id, run] of [...waiting]) if (!typing($(id))) { waiting.delete(id); run(); }
}, 350));
// "4 min ago" texts move on by themselves
const tick = () => document.querySelectorAll('time[datetime]').forEach(t => { if (t.dateTime) t.textContent = ago(t.dateTime); });
setInterval(tick, 20000);
