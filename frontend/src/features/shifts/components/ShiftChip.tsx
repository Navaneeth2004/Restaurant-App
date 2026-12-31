import { useState } from 'react';
import { formatTime } from 'lib/format/local-time';
import { useShift } from '../hooks/useShift';
import ShiftDialog from './ShiftDialog';

/** Whether the cash drawer has an open shift. Tapping it opens, moves cash in or out of, or closes the shift. Hidden when the server cannot be reached. */
export default function ShiftChip() {
  const s = useShift();
  const [open, setOpen] = useState(false);
  if (s.loading && !s.shift) return null;
  if (s.error) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={`w-full text-left rounded-lg border px-3 py-2 text-xs font-semibold ${s.shift ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>
        {s.shift ? `Shift open · ${s.shift.opened_by ?? 'staff'} · since ${formatTime(s.shift.opened_at)}` : 'No shift open · tap to open'}
      </button>
      {open && <ShiftDialog shift={s.shift} onClose={() => setOpen(false)} onChanged={s.reload} />}
    </>
  );
}
