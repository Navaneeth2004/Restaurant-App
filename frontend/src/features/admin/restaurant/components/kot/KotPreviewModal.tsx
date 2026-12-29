import { useState } from 'react';
import ChoicePills from 'components/ui/base/ChoicePills';
import Modal from 'components/ui/base/Modal';
import KotTicket from 'features/kitchen/print/KotTicket';
import { KIND_LABEL, sampleTicket } from 'features/kitchen/print/ticket-text';
import type { KotPaper, TicketKind } from 'types/restaurant/print';

const KINDS: TicketKind[] = ['new', 'added', 'cancelled', 'moved'];

/** Every kind of ticket as it prints on the chosen roll (the same piece the printer uses). */
export default function KotPreviewModal({ paper, onClose }: { paper: KotPaper; onClose: () => void }) {
  const [kind, setKind] = useState<TicketKind>('new');
  return (
    <Modal title="Ticket preview" className="max-w-md" onClose={onClose} showClose>
      <h3 className="font-bold text-white text-base mb-3">Kitchen ticket preview</h3>
      <ChoicePills label="Ticket kind" value={kind} onChange={v => setKind(KINDS.find(k => k === v) ?? 'new')} scroll
        options={KINDS.map(k => ({ value: k, label: KIND_LABEL[k] }))} />
      <div className="mt-4 bg-zinc-300 py-4 px-2 overflow-x-auto rounded-lg">
        <KotTicket ticket={sampleTicket(kind)} paper={paper} />
      </div>
      <p className="text-zinc-500 text-[11px] mt-3">Shown at the real width of a {paper} mm roll, black and white. What you see here is what prints.</p>
    </Modal>
  );
}
