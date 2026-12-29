import { useState } from 'react';
import ViewHeader from 'components/layout/ViewHeader';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useAuth } from 'state/auth/useAuth';
import AnalyticsPanel from '../analytics/AnalyticsPanel';
import StockPanel from '../stock/StockPanel';

/** Inventory: the stock everyone can record, and (for the admin) the analytics. */
export default function InventoryView() {
  const { isOn } = useFeatures();
  const { user } = useAuth();
  const [tab, setTab] = useState('stock');
  const analytics = user?.role === 'admin' && isOn(FEATURE.inventoryAnalytics);
  const tabs = analytics ? [{ key: 'stock', label: 'Stock' }, { key: 'analytics', label: 'Analytics' }] : undefined;
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <ViewHeader title="Inventory" tabs={tabs} active={analytics ? tab : undefined} onSelect={setTab} />
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">{analytics && tab === 'analytics' ? <AnalyticsPanel /> : <StockPanel />}</div>
    </div>
  );
}
