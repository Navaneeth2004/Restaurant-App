import { useState } from 'react';

interface Props { busy: boolean; initialName: string; onAdd: (name: string, phone: string) => Promise<boolean>; onCancel: () => void }

/** Name and phone of a customer who has no account yet. */
export default function NewCustomer({ busy, initialName, onAdd, onCancel }: Props) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState('');
  return (
    <div>
      <div className="flex gap-2" style={{ marginBottom: 8 }}>
        <input aria-label="New customer name" className="bill-field" placeholder="Name" maxLength={80} value={name} onChange={e => setName(e.target.value)} />
        <input aria-label="New customer phone" className="bill-field" type="tel" placeholder="Phone" maxLength={20} value={phone} onChange={e => setPhone(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="button" className="bill-btn" onClick={onCancel} disabled={busy}>Back</button>
        <button type="button" className="bill-btn" disabled={busy || !name.trim()} onClick={() => void onAdd(name.trim(), phone)}>Add customer</button>
      </div>
    </div>
  );
}
