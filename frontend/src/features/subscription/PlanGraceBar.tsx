import { formatDate } from 'lib/format/local-time';
import { useDevice } from 'state/device/useDevice';

/** One thin bar under the top bar while the plan has ended but the grace days keep everything working: says when read-only starts. */
export default function PlanGraceBar() {
  const grace = useDevice().status?.plan_grace;
  if (!grace) return null;
  return (
    <div role="status" className="flex items-center gap-2 px-3 py-2 border-b text-xs font-medium leading-snug bg-amber-500/10 text-amber-400 border-amber-500/30">
      <span className="flex-1 min-w-0">
        Your plan ended on {formatDate(grace.ended_at)}. You can keep working until {formatDate(grace.read_only_at)}, then the app becomes read-only until the plan is extended.
        {grace.contact ? ` Contact: ${grace.contact}` : ''}
      </span>
    </div>
  );
}
