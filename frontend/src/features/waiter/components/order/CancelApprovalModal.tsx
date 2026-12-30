import { useState } from 'react';
import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import ReasonDialog from 'components/ui/dialogs/ReasonDialog';

interface Props {
  /** What the server said was the reason it needs approval ("The bill was already printed."). */
  why: string;
  /** The approver's PIN and the reason that was typed: the cancel is sent again with them. */
  onApprove: (pin: string, reason: string) => void;
  onClose: () => void;
}

/** The order is not fresh any more, was served, or its bill was printed: an admin or a supervisor approves the cancel with a reason and their PIN. */
export default function CancelApprovalModal({ why, onApprove, onClose }: Props) {
  const [reason, setReason] = useState<string | null>(null);
  if (reason === null) {
    return (
      <ReasonDialog title="Approval needed" confirmLabel="Continue" onSubmit={setReason} onCancel={onClose}
        message={`${why} A supervisor or an admin must approve this cancel: type the reason, then they enter their PIN. It is saved in the bill log.`} />
    );
  }
  return <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve this cancel" verify={checkApprover} onSuccess={pin => onApprove(pin, reason)} onCancel={onClose} />;
}
