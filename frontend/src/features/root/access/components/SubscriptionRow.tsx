import type { Subscription } from 'types/office/root';
import Badge from '../../ui/Badge';

interface Props { sub: Subscription; totalFeatures: number; onEdit: () => void; onCopy: () => void; onDelete: () => void }

const BTN = 'btn btn-sm justify-center px-2';

export default function SubscriptionRow({ sub, totalFeatures, onEdit, onCopy, onDelete }: Props) {
  const off = sub.disabled.length;
  return (
    <li className="px-4 py-3.5 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-x-2 gap-y-1 flex-wrap">
          <span className="text-white text-sm font-semibold">{sub.name}</span>
          <span className="font-mono text-[10px] text-zinc-500">{sub.slug}</span>
        </div>
        <div className="mt-1">{off === 0 ? <Badge tone="green">everything on</Badge> : <Badge tone="amber">{`${off} of ${totalFeatures} off`}</Badge>}</div>
        <p className="text-zinc-500 text-xs mt-1.5">{sub.restaurants} restaurant{sub.restaurants === 1 ? '' : 's'}{sub.description ? ` · ${sub.description}` : ''}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-shrink-0">
        <button type="button" className={BTN} onClick={onEdit}>Edit</button>
        <button type="button" className={BTN} onClick={onCopy}>Duplicate</button>
        <button type="button" className={`${BTN} btn-danger`} onClick={onDelete}>Delete</button>
      </div>
    </li>
  );
}
