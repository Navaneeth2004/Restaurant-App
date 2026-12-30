import { useState } from 'react';
import Modal from 'components/ui/base/Modal';

interface Props {
  title: string;
  message: string;
  confirmLabel?: string;
  /** Fewest characters that count as a reason (the server asks for the same). */
  minLength?: number;
  z?: number;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}

/** Asks the person to type WHY before a sensitive action (deleting a bill, cancelling after the bill was printed). */
export default function ReasonDialog({ title, message, confirmLabel = 'Continue', minLength = 3, z = 70, onSubmit, onCancel }: Props) {
  const [reason, setReason] = useState('');
  const ready = reason.trim().length >= minLength;
  return (
    <Modal title={title} onClose={onCancel} z={z}>
      <h3 className="font-bold text-white text-sm leading-tight">{title}</h3>
      <p className="text-zinc-400 text-xs leading-relaxed mt-1 mb-3">{message}</p>
      <label className="label" htmlFor="reason-text">Reason</label>
      <textarea id="reason-text" className="input w-full" rows={3} maxLength={200} value={reason} onChange={e => setReason(e.target.value)} />
      <div className="flex gap-2 mt-4">
        <button type="button" className="btn flex-1 text-sm" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!ready} onClick={() => onSubmit(reason.trim())}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
