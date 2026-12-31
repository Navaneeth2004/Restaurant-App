import Icon, { IconName } from 'components/ui/base/Icon';
import { ACCOUNT_METHOD, PAYMENT_METHODS } from 'config/payment';

export const METHOD_ICON: Record<string, IconName> = { cash: 'cash', upi: 'phone', card: 'card', cheque: 'cheque', split: 'split', account: 'user' };

/** `withAccount` adds "On account" (only when a bill is first paid: not for an edit of a paid bill). */
export default function PaymentMethodGrid({ value, onChange, withAccount = false }: { value: string; onChange: (key: string) => void; withAccount?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2 mb-4">
      {(withAccount ? [...PAYMENT_METHODS, ACCOUNT_METHOD] : PAYMENT_METHODS).map(m => (
        <button key={m.key} type="button" className="bill-chip" aria-pressed={value === m.key} onClick={() => onChange(m.key)}>
          <Icon name={METHOD_ICON[m.key] ?? 'cash'} className="w-4 h-4" strokeWidth={1.8} />{m.label}
        </button>
      ))}
    </div>
  );
}
