import { useState } from 'react';

interface Props { busy: boolean; onAdd: (name: string, phone: string, limit: string) => Promise<boolean> }

/** Name, phone and an optional credit limit for a new customer account. */
export default function NewCustomerForm({ busy, onAdd }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [limit, setLimit] = useState('');
  const add = async (): Promise<void> => { if (await onAdd(name.trim(), phone, limit)) { setName(''); setPhone(''); setLimit(''); } };
  return (
    <div className="flex flex-wrap gap-2 items-end mb-4">
      <input aria-label="Customer name" className="input" placeholder="Name" maxLength={80} value={name} onChange={e => setName(e.target.value)} />
      <input aria-label="Customer phone" className="input" type="tel" placeholder="Phone" maxLength={20} value={phone} onChange={e => setPhone(e.target.value)} />
      <input aria-label="Credit limit" className="input w-32" type="number" min="0" placeholder="Limit (optional)" value={limit} onChange={e => setLimit(e.target.value)} />
      <button type="button" className="btn btn-brand text-sm" disabled={busy || !name.trim()} onClick={() => void add()}>Add customer</button>
    </div>
  );
}
