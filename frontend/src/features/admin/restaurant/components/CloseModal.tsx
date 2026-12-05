import { useState } from 'react';
import { checkPin } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import { MAX_PIN_LENGTH } from 'config/constants';
import { digitsOnly } from 'lib/input/input';
import { closeProblem } from '../hooks/close-account';
import { useCloseAccount } from '../hooks/useCloseAccount';

type Download = 'backup' | 'sales' | null;
const PIN_TEXT = { backup: 'Enter the admin PIN to download the backup', sales: 'Enter the admin PIN to export sales data' } as const;

/** Close the account: 1) keep a copy (each download asks for the admin PIN), 2) owner password + admin PIN + the code emailed to the owner. */
export default function CloseModal({ onClose }: { onClose: () => void }) {
  const c = useCloseAccount();
  const [step, setStep] = useState<1 | 2>(1);
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [download, setDownload] = useState<Download>(null);
  const problem = closeProblem(password, pin, code);

  const afterPin = (): void => {
    const which = download;
    setDownload(null);
    if (which === 'backup') void c.downloadBackup(); else if (which === 'sales') void c.downloadRevenue();
  };

  return (
    <Modal title="Close account" className="max-w-sm border-red-500/40" z={60} onClose={onClose}>
      {download && <PinModal title="Admin PIN required" subtitle={PIN_TEXT[download]} verify={checkPin} onSuccess={afterPin} onCancel={() => setDownload(null)} />}
      {step === 1 ? (
        <>
          <h3 className="font-bold text-white text-base mb-1">Close this account?</h3>
          <p className="text-zinc-400 text-xs leading-relaxed mb-4">Every device is signed out and nobody can log in. Your data is kept for 90 days, and support can reopen the account. Keep a copy first (each download asks for the admin PIN):</p>
          <div className="grid grid-cols-1 gap-2 mb-4">
            <button type="button" className="btn btn-sm" disabled={c.backupBusy} onClick={() => setDownload('backup')}>{c.backupBusy ? <><Spinner />Preparing…</> : 'Download backup (zip)'}</button>
            <button type="button" className="btn btn-sm" disabled={c.exporting} onClick={() => setDownload('sales')}>{c.exporting ? <><Spinner />Preparing…</> : 'Download sales, last 12 months (CSV)'}</button>
          </div>
          <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={onClose}>Cancel</button><button type="button" className="btn btn-danger flex-1" onClick={() => setStep(2)}>Continue</button></div>
        </>
      ) : (
        <form onSubmit={e => { e.preventDefault(); if (!problem) void c.close(password, pin, code); }}>
          <h3 className="font-bold text-white text-base mb-1">Confirm it is you</h3>
          <p className="text-zinc-400 text-xs mb-4">Enter the owner password and an admin PIN, then the 6-digit code we email to the owner.</p>
          <div className="space-y-3">
            <div><label className="label" htmlFor="ca-pw">Owner password</label><input id="ca-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus /></div>
            <div><label className="label" htmlFor="ca-pin">Admin PIN</label><input id="ca-pin" className="input font-mono tracking-widest" type="password" inputMode="numeric" maxLength={MAX_PIN_LENGTH} value={pin} onChange={e => setPin(digitsOnly(e.target.value, MAX_PIN_LENGTH))} /></div>
            <div><label className="label" htmlFor="ca-code">Email code</label>
              <div className="flex gap-2">
                <input id="ca-code" className="input font-mono tracking-widest" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(digitsOnly(e.target.value, 6))} />
                <button type="button" className="btn btn-sm flex-shrink-0" disabled={c.sending || c.wait > 0} onClick={() => { void c.sendCode(); }}>{c.sending ? <Spinner /> : c.wait > 0 ? `Send again in ${c.wait}s` : c.sentTo ? 'Send again' : 'Email me a code'}</button>
              </div>
              {c.sentTo && <p role="status" className="text-emerald-400 text-[11px] mt-1">Code sent to {c.sentTo}.</p>}
            </div>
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
