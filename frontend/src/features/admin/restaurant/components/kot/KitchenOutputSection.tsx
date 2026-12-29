import { useState } from 'react';
import ChoicePills from 'components/ui/base/ChoicePills';
import SectionCard from 'components/ui/base/SectionCard';
import { useKitchens } from 'features/kitchen/hooks/useKitchens';
import type { SettingsFormState } from '../../hooks/useSettingsForm';
import KitchenKotList from './KitchenKotList';
import KotPreviewModal from './KotPreviewModal';

const OUTPUTS = [
  { value: 'screen', label: 'Kitchen screen' }, { value: 'kot', label: 'Printed tickets (KOT)' }, { value: 'both', label: 'Both' },
];
const PAPERS = [{ value: '58', label: '58 mm roll' }, { value: '80', label: '80 mm roll' }];

/** What the kitchen gets: the screen, paper tickets, or both. Which tickets a kitchen prints is switched on its own Alerts bar. */
export default function KitchenOutputSection({ s }: { s: SettingsFormState }) {
  const { form, set } = s;
  const [preview, setPreview] = useState(false);
  const kitchens = useKitchens();
  const prints = form.kitchen_output !== 'screen';
  const paper = form.kot_paper_mm === '80' ? '80' : '58';

  return (
    <SectionCard title="Kitchen Output" badge="KOT"
      desc="Show orders on the kitchen screen, print a ticket for the kitchen, or both. With printed tickets only, the waiter taps Served on the order when the food is delivered.">
      <ChoicePills label="Kitchen output" options={OUTPUTS} value={form.kitchen_output} onChange={v => set('kitchen_output', v)} />
      {prints && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <ChoicePills label="Paper roll" options={PAPERS} value={form.kot_paper_mm} onChange={v => set('kot_paper_mm', v)} />
            <button type="button" className="btn text-xs" onClick={() => setPreview(true)}>Preview tickets</button>
          </div>
          {kitchens.length > 1 && <KitchenKotList kitchens={kitchens} edits={s.kitchenKot} onChoose={s.chooseKitchenKot} />}
          <p className="text-zinc-600 text-[11px] leading-relaxed">
            To print, open the Kitchen screen on the device next to the printer and switch &quot;Print tickets on this device&quot; on.
            Which kinds of ticket are printed (new, added, cancelled, table changes) is chosen on that kitchen's Alerts bar.
          </p>
        </div>
      )}
      {preview && <KotPreviewModal paper={paper} onClose={() => setPreview(false)} />}
    </SectionCard>
  );
}
