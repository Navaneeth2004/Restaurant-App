import { useState } from 'react';
import CloseModal from './CloseModal';

/** Danger card at the bottom of the Restaurant settings. */
export default function CloseAccountSection() {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
      <h3 className="font-bold text-red-400 text-sm mb-1">Close account</h3>
      <p className="text-zinc-500 text-xs leading-relaxed mb-3">Stop using this restaurant. You can download a copy of your data first. It is kept for 90 days and support can reopen it.</p>
      <button type="button" className="btn btn-danger btn-sm" onClick={() => setOpen(true)}>Close account…</button>
      {open && <CloseModal onClose={() => setOpen(false)} />}
    </section>
  );
}
