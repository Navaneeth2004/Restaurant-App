import { useState } from 'react';
import ViewHeader from 'components/layout/ViewHeader';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useAuth } from 'state/auth/useAuth';
import AnalyticsPanel from '../analytics/AnalyticsPanel';
import RecipesPanel from '../recipes/RecipesPanel';
import StockPanel from '../stock/StockPanel';

/** Inventory: the stock everyone can record, and (for the admin) the analytics. */
export default function InventoryView() {
  const { isOn } = useFeatures();
  const { user } = useAuth();
  const [tab, setTab] = useState('stock');
  const admin = user?.role === 'admin';
  const analytics = admin && isOn(FEATURE.inventoryAnalytics);
  const recipes = admin && isOn(FEATURE.inventoryRecipes);
  const tabs = [{ key: 'stock', label: 'Stock' }, ...(recipes ? [{ key: 'recipes', label: 'Recipes' }] : []), ...(analytics ? [{ key: 'analytics', label: 'Analytics' }] : [])];
  const shown = tabs.length > 1 ? tab : 'stock';
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <ViewHeader title="Inventory" tabs={tabs.length > 1 ? tabs : undefined} active={tabs.length > 1 ? shown : undefined} onSelect={setTab} />
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        {shown === 'analytics' ? <AnalyticsPanel /> : shown === 'recipes' ? <RecipesPanel /> : <StockPanel />}
      </div>
    </div>
  );
}
