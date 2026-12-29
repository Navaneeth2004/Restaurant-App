import { sendTestReport } from 'api/restaurant/settings.api';
import SectionCard from 'components/ui/base/SectionCard';
import Toggle from 'components/ui/base/Toggle';
import Spinner from 'components/ui/feedback/Spinner';
import { useToastAction } from 'hooks/async/useToastAction';
import { useToast } from 'state/toast/useToast';
import type { SettingsFormState } from '../hooks/useSettingsForm';

/** The daily closing report: a summary of the day's bills, emailed once at the chosen local time. */
export default function ReportEmailSection({ s }: { s: SettingsFormState }) {
  const { form, set } = s;
  const on = form.report_email_enabled === 'true';
  const toast = useToast();
  const { busy, run } = useToastAction();
  const test = (): void => {
    void run(async () => { const r = await sendTestReport(); toast(`Test report sent to ${r.sent_to}`, 'success'); }, { failure: 'Could not send the test report' });
  };

  return (
    <SectionCard title="Daily Closing Report" badge="Email"
      desc="A summary of the day's bills, payments and top items, emailed to you once a day at the time you choose.">
      <div className="flex items-center justify-between gap-3 mb-4">
        <span className="text-sm text-zinc-300">Send the report every day</span>
        <Toggle enabled={on} label="Send the daily closing report" onChange={() => set('report_email_enabled', on ? 'false' : 'true')} />
      </div>
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${on ? '' : 'opacity-50'}`}>
        <div>
          <label className="label" htmlFor="rs-report-time">Send at (restaurant time)</label>
          <input id="rs-report-time" type="time" className="input font-mono" value={form.report_email_time} disabled={!on}
            onChange={e => set('report_email_time', e.target.value)} />
          <p className="text-zinc-700 text-[10px] mt-1">For example 23:00, after you close</p>
        </div>
        <div>
          <label className="label" htmlFor="rs-report-to">Send to</label>
          <input id="rs-report-to" type="email" className="input" placeholder="Leave empty to use your account email" maxLength={120}
            value={form.report_email_to} disabled={!on} onChange={e => set('report_email_to', e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button type="button" className="btn text-xs" onClick={test} disabled={busy || s.dirty}>
          {busy ? <><Spinner />Sending…</> : 'Send me a test'}
        </button>
        <span className="text-zinc-600 text-[11px]">{s.dirty ? 'Save your changes first' : "Sends today's report so far"}</span>
      </div>
    </SectionCard>
  );
}
