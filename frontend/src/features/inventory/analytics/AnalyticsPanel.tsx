import { useState } from 'react';
import PillTabs from 'components/layout/PillTabs';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useAnalytics } from '../hooks/useAnalytics';
import DrillModal from './DrillModal';
import Downloads from './Downloads';
import Overview from './Overview';
import PeriodBar from './PeriodBar';
import LedgerSection from './sections/LedgerSection';
import PurchasesSection from './sections/PurchasesSection';
import RecipesSection from './sections/RecipesSection';
import SoldSection from './sections/SoldSection';
import StockValueSection from './sections/StockValueSection';
import UsageSection from './sections/UsageSection';
import WastageSection from './sections/WastageSection';

const TABS = [
  { key: 'overview', label: 'Overview' }, { key: 'sold', label: 'Counted dishes' }, { key: 'wastage', label: 'Wastage' }, { key: 'purchases', label: 'Purchases' },
  { key: 'usage', label: 'Usage' }, { key: 'stock', label: 'Stock value' }, { key: 'ledger', label: 'Ledger' },
];

/** Inventory analytics: a period, a row of sections, and the numbers for that period. */
export default function AnalyticsPanel() {
  const x = useAnalytics();
  const { isOn } = useFeatures();
  const [tab, setTab] = useState('overview');
  const [drill, setDrill] = useState<number | null>(null);
  const a = x.data;
  const recipes = a && a.recipes.available ? a.recipes : null;
  const tabs = recipes ? [...TABS.slice(0, 5), { key: 'recipes', label: 'Recipes' }, ...TABS.slice(5)] : TABS;
  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <PeriodBar {...x.bar} />
      <PillTabs tabs={tabs} active={recipes || tab !== 'recipes' ? tab : 'overview'} onSelect={setTab} label="Inventory analytics sections" />
      {x.loading && !a && <PageSpinner />}
      <ErrorNotice error={x.error} onRetry={x.reload} fallback="Could not load the analytics" />
      {a && (
        <>
          {(tab === 'overview' || (tab === 'recipes' && !recipes)) && <Overview a={a} onTab={setTab} recipesOn={isOn(FEATURE.inventoryRecipes)} />}
          {tab === 'recipes' && recipes && <RecipesSection r={recipes} sym={a.currency} />}
          {tab === 'sold' && <SoldSection sold={a.sold} sym={a.currency} />}
          {tab === 'wastage' && <WastageSection w={a.wastage} sym={a.currency} />}
          {tab === 'purchases' && <PurchasesSection p={a.purchases} sym={a.currency} />}
          {tab === 'usage' && <UsageSection usage={a.usage} counts={a.stocktakes} sym={a.currency} onOpen={setDrill} />}
          {tab === 'stock' && <StockValueSection stock={a.stock} sym={a.currency} onOpen={setDrill} />}
          {tab === 'ledger' && <LedgerSection period={x.period} stock={a.stock} sym={a.currency} />}
          {isOn(FEATURE.exportInventory) && <Downloads period={x.period} />}
          {drill !== null && <DrillModal id={drill} period={x.period} sym={a.currency} onClose={() => setDrill(null)} />}
        </>)}
    </div>
  );
}
