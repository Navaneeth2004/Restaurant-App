import AdvancedAnalytics from 'features/reports/advanced/components/AdvancedAnalytics';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import BasicAnalytics from './BasicAnalytics';

/** The Analytics tab is shown by its own switch; inside it, advanced analytics replaces the basic view while that switch is on. */
export default function AnalyticsTab() {
  const { isOn } = useFeatures();
  return isOn(FEATURE.reportsAnalyticsAdvanced) ? <AdvancedAnalytics /> : <BasicAnalytics />;
}
