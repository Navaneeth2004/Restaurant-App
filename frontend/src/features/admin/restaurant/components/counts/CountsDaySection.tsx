import SectionCard from 'components/ui/base/SectionCard';
import Toggle from 'components/ui/base/Toggle';
import type { SettingsFormState } from '../../hooks/useSettingsForm';

/** When the day starts for portion counts: at that time every counted item goes back to its start amount. */
export default function CountsDaySection({ s }: { s: SettingsFormState }) {
  const { form, set } = s;
  const on = form.counts_auto_reset === 'true';
  return (
    <SectionCard title="Start of Day" badge="Portion counts"
      desc="Items with a portion count go back to their start amount (for example 100 Alfaham) at the time you choose, so each day begins fresh.">
      <div className="flex items-center justify-between gap-3 mb-4">
        <span className="text-sm text-zinc-300">Start the day automatically</span>
        <Toggle enabled={on} label="Start the day automatically" onChange={() => set('counts_auto_reset', on ? 'false' : 'true')} />
      </div>
      <div className={on ? '' : 'opacity-50'}>
        <label className="label" htmlFor="rs-day-start">Day starts at (restaurant time)</label>
        <input id="rs-day-start" type="time" className="input font-mono w-full sm:w-44" value={form.counts_reset_time} disabled={!on} onChange={e => set('counts_reset_time', e.target.value)} />
        <p className="text-zinc-700 text-[10px] mt-1">For example 06:00. You can also press Start of day in Admin → Menu at any time.</p>
      </div>
    </SectionCard>
  );
}
