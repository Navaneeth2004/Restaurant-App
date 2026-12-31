import { useState } from 'react';
import Spinner from 'components/ui/feedback/Spinner';
import { useSettingsForm } from '../hooks/useSettingsForm';
import BrandSection from './sections/BrandSection';
import CloseAccountSection from './CloseAccountSection';
import GstSection from './sections/GstSection';
import IdentitySection from './sections/IdentitySection';
import LockSettings from './sections/LockSettings';
import OverdueSection from './sections/OverdueSection';
import TaxSection from './sections/TaxSection';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import BillDetailsSection from '../../billstyles/components/BillDetailsSection';
import BillStylesSection from '../../billstyles/components/BillStylesSection';
import KitchenOutputSection from './kot/KitchenOutputSection';
import BillChargesSection from './charges/BillChargesSection';
import ApprovalsSection from 'features/admin/restaurant/components/approvals/ApprovalsSection';
import BusinessDaySection from './day/BusinessDaySection';
import InvoiceSection from './invoice/InvoiceSection';
import LeakGuardSection from './leak/LeakGuardSection';
import CountsDaySection from './counts/CountsDaySection';
import ReportEmailSection from './ReportEmailSection';
import PlansScreen from './subscription/PlansScreen';
import SubscriptionCard from './subscription/SubscriptionCard';

export default function RestaurantPanel() {
  const s = useSettingsForm();
  const { isOn } = useFeatures();
  const [plans, setPlans] = useState(false);
  if (plans) return <PlansScreen onBack={() => setPlans(false)} />;
  return (
    <div className="space-y-5 pb-2">
      <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (s.dirty && !s.problem) void s.save(); }}>
        <IdentitySection s={s} />
        <TaxSection s={s} />
        <BillChargesSection s={s} />
        <ApprovalsSection s={s} />
        <LeakGuardSection />
        <BusinessDaySection s={s} />
        <GstSection s={s} />
        <InvoiceSection />
        {isOn(FEATURE.billStyles) && <BillDetailsSection form={s.form} set={s.set} />}
        {isOn(FEATURE.reportsDailyEmail) && <ReportEmailSection s={s} />}
        {isOn(FEATURE.kitchen) && <KitchenOutputSection s={s} />}
        {isOn(FEATURE.inventoryCounts) && <CountsDaySection s={s} />}
        <BrandSection s={s} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5"><SubscriptionCard onPlans={() => setPlans(true)} /><OverdueSection s={s} /></div>
        {isOn(FEATURE.billStyles) && <BillStylesSection />}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 py-3 border-t border-surface-border">
          <button type="submit" className="btn btn-brand w-full sm:w-auto px-6 py-2.5 text-sm font-semibold" disabled={s.busy || !s.dirty || s.problem !== null}>
            {s.busy ? <><Spinner />Saving…</> : 'Save Settings'}
          </button>
          {s.problem && s.dirty ? <span role="alert" className="text-red-400 text-xs">{s.problem}</span>
            : <span className="text-zinc-600 text-xs">Saves everything above, including GST and branding</span>}
        </div>
        <LockSettings />
      </form>
      <CloseAccountSection />
    </div>
  );
}
