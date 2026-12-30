import SectionCard from 'components/ui/base/SectionCard';
import { minutesToTime, timeToMinutes } from 'lib/format/local-time';
import type { SettingsFormState } from 'features/admin/restaurant/hooks/useSettingsForm';

/** When a business day starts. A restaurant open past midnight picks e.g. 04:00 so the late bills stay on the day they belong to. */
export default function BusinessDaySection({ s }: { s: SettingsFormState }) {
  const { form, set } = s;
  const minutes = Number(form.day_start_min) || 0;
  return (
    <SectionCard title="Business day" badge="Reports"
      desc="The day the reports, History, the dashboard and the daily email count a bill on. If you stay open past midnight, choose when your day really starts: with 04:00, a bill at 01:00 belongs to the day before.">
      <label className="label" htmlFor="rs-business-day">Business day starts at (restaurant time)</label>
      <input id="rs-business-day" type="time" className="input font-mono w-full sm:w-44" value={minutesToTime(minutes)}
        onChange={e => { const m = timeToMinutes(e.target.value); if (m !== null && m <= 720) set('day_start_min', String(m)); }} />
      <p className="text-zinc-700 text-[10px] mt-1">Between 00:00 and 12:00. 00:00 is an ordinary calendar day.</p>
      {minutes > 0 && (
        <p className="text-amber-400 text-xs mt-3 leading-relaxed">
          This also re-files bills already taken: after saving, a bill closed before {minutesToTime(minutes)} counts on the day before in every report.
          Invoice numbers and the dates printed on bills, and the GST and revenue exports, keep the real calendar date.
        </p>
      )}
    </SectionCard>
  );
}
