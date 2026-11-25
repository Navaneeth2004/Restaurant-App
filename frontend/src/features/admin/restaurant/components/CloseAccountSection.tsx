import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import { MAX_PIN_LENGTH } from 'config/constants';
import { digitsOnly } from 'lib/input/input';
import { closeProblem } from '../hooks/close-account';
import { useCloseAccount } from '../hooks/useCloseAccount';

function CloseModal({ onClose }: { onClose: () => void }) {
  const c = useCloseAccount();
  const [step, setStep] = useState<1 | 2>(1);
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const problem = closeProblem(password, pin);

  return (
    <Modal title="Close account" className="max-w-sm border-red-500/40" z={60} onClose={onClose}>
      {step === 1 ? (
        <>
          <h3 className="font-bold text-white text-base mb-1">Close this account?</h3>
          <p className="text-zinc-400 text-xs leading-relaxed mb-4">Every device is signed out and nobody can log in. Your data is kept for 90 days, and support can reopen the account. Keep a copy first:</p>
          <div className="grid grid-cols-1 gap-2 mb-4">
            <button type="button" className="btn btn-sm" disabled={c.backupBusy} onClick={c.downloadBackup}>{c.backupBusy ? <><Spinner />Preparing…</> : 'Download backup (zip)'}</button>
            <button type="button" className="btn btn-sm" disabled={c.exporting} onClick={c.downloadRevenue}>{c.exporting ? <><Spinner />Preparing…</> : 'Download sales, last 12 months (CSV)'}</button>
          </div>
          <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={onClose}>Cancel</button><button type="button" className="btn btn-danger flex-1" onClick={() => setStep(2)}>Continue</button></div>
        </>
      ) : (
        <form onSubmit={e => { e.preventDefault(); if (!problem) void c.close(password, pin); }}>
          <h3 className="font-bold text-white text-base mb-1">Confirm it is you</h3>
          <p className="text-zinc-400 text-xs mb-4">Enter the owner password and an admin PIN to close the account.</p>
          <div className="space-y-3">
            <div><label className="label" htmlFor="ca-pw">Owner password</label><input id="ca-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus /></div>
            <div><label className="label" htmlFor="ca-pin">Admin PIN</label><input id="ca-pin" className="input font-mono tracking-widest" type="password" inputMode="numeric" maxLength={MAX_PIN_LENGTH} value={pin} onChange={e => setPin(digitsOnly(e.target.value, MAX_PIN_LENGTH))} /></div>
            {c.error && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{c.error}</p>}
          </div>
          <div className="flex gap-2 mt-5">
            <button type="button" className="btn flex-1" onClick={() => setStep(1)} disabled={c.closing}>Back</button>
            <button type="submit" className="btn btn-danger flex-1" disabled={c.closing || problem !== null}>{c.closing ? <Spinner /> : 'Close account'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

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
