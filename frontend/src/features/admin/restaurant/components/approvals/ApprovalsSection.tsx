import SectionCard from 'components/ui/base/SectionCard';
import Toggle from 'components/ui/base/Toggle';
import { clampField } from 'features/admin/restaurant/hooks/settings-form';
import type { SettingsFormState } from 'features/admin/restaurant/hooks/useSettingsForm';

/** Who may approve what: how much a supervisor may discount, whether a supervisor may make a bill free, and how long a waiter may cancel alone. */
export default function ApprovalsSection({ s }: { s: SettingsFormState }) {
  const { form, set } = s;
  const strict = form.cancel_grace_seconds.trim() === '0';
  return (
    <SectionCard title="Approvals" badge="Control"
      desc="An admin can approve anything. A supervisor (add one under Staff) can approve cancels, discounts and free bills with their own PIN, within the limits below. Every approval is saved in the bill log with both names.">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0"><label className="label" htmlFor="rs-sup-cap">Most a supervisor may discount (%)</label>
          <input id="rs-sup-cap" className="input" inputMode="numeric" value={form.supervisor_discount_cap}
            onChange={e => { const v = clampField(e.target.value, 0, 100); if (v !== null) set('supervisor_discount_cap', v); }} />
          <p className="text-zinc-600 text-[11px] mt-1">Above this only an admin can approve. 0 = supervisors cannot discount, 100 = no limit.</p></div>
        <div className="min-w-0"><label className="label" htmlFor="rs-grace">A waiter may cancel alone for (seconds)</label>
          <input id="rs-grace" className="input" inputMode="numeric" value={form.cancel_grace_seconds}
            onChange={e => { const v = clampField(e.target.value, 0, 3600); if (v !== null) set('cancel_grace_seconds', v); }} />
          <p className="text-zinc-600 text-[11px] mt-1">After an order was placed. Later, once it is served, or once the bill is printed, a supervisor or an admin must approve.</p></div>
      </div>
      {strict && <p className="text-amber-400 text-xs mt-3">With 0, every cancel needs approval, even a mistyped item.</p>}
      <div className="flex items-center gap-2.5 mt-4">
        <Toggle enabled={form.supervisor_comp !== 'false'} label="A supervisor may make a bill complimentary" onChange={() => set('supervisor_comp', form.supervisor_comp === 'false' ? 'true' : 'false')} />
        <span className="text-sm text-zinc-300">A supervisor may make a bill complimentary (free)</span>
      </div>
      <div className="flex items-center gap-2.5 mt-3">
        <Toggle enabled={form.require_open_shift === 'true'} label="A cash shift must be open to close a bill" onChange={() => set('require_open_shift', form.require_open_shift === 'true' ? 'false' : 'true')} />
        <span className="text-sm text-zinc-300">A cash shift must be open before a bill can be closed</span>
      </div>
    </SectionCard>
  );
}
