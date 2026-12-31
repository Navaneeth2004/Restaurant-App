import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import TopBar from 'components/layout/TopBar';
import EmptyState from 'components/ui/feedback/EmptyState';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import LoginScreen from 'features/auth/components/LoginScreen';
import StaffSetupScreen from 'features/auth/components/StaffSetupScreen';
import OfflineBar from 'features/offline/components/OfflineBar';
import WelcomePopup from 'features/notifications/components/WelcomePopup';
import LeakAlerts from 'features/leakguard/LeakAlerts';
import PlanEndedScreen from 'features/subscription/PlanEndedScreen';
import PlanGraceBar from 'features/subscription/PlanGraceBar';
import { isOnline } from 'lib/offline/connection';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useAuth } from 'state/auth/useAuth';
import { useDevice } from 'state/device/useDevice';
import { useFeatures } from 'state/features/useFeatures';
import { PreviousViewContext } from 'state/nav/previous-view';
import ScreenBoundary from './ScreenBoundary';
import { preloadViews, viewsForRole } from './views';

export default function Shell() {
  const { user } = useAuth();
  const { status } = useDevice();
  const { anyOn } = useFeatures();
  const { isLocked, ensureUnlocked, lock, touch, config } = useAdminLock();
  const [selected, setSelected] = useState<string | null>(null);
  const [previous, setPrevious] = useState<string | null>(null);
  const [skippedSetup, setSkippedSetup] = useState(false);

  // While the internet works, fetch the other screens quietly, so none of them needs it the first time it is opened.
  const role = user?.role;
  useEffect(() => {
    if (!role) return undefined;
    const t = setTimeout(() => { if (isOnline()) void preloadViews(role); }, 3000);
    return () => clearTimeout(t);
  }, [role]);

  // A screen root switched off disappears; if it was the open one, `current` falls back to the first screen left.
  const views = useMemo(() => (user ? viewsForRole(user.role).filter(v => anyOn(v.features)) : []), [user, anyOn]);
  const current = views.find(v => v.key === selected) ?? views[0] ?? null;
  const onLockedView = !!current?.adminLocked;
  const firstOpen = useMemo(() => views.find(v => !v.adminLocked)?.key ?? null, [views]);
  const blocked = isLocked && onLockedView;

  // The lock can engage while a locked screen is already open (idle, or the tab was in the background): ask for the PIN at once,
  // and if it is refused go to a screen that needs none.
  useEffect(() => {
    if (!blocked) return;
    void ensureUnlocked().then(ok => { if (!ok) setSelected(firstOpen); });
  }, [blocked, ensureUnlocked, firstOpen]);

  // Working inside a locked screen counts as being there: the timeout runs from the last touch, not from the unlock.
  useEffect(() => {
    if (!onLockedView || isLocked) return undefined;
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => { window.removeEventListener('pointerdown', touch); window.removeEventListener('keydown', touch); };
  }, [onLockedView, isLocked, touch]);

  const select = useCallback(async (key: string) => {
    const target = views.find(v => v.key === key);
    if (!target) return;
    if (target.adminLocked && !(await ensureUnlocked())) return;
    if (current?.adminLocked && !target.adminLocked) {
      touch();
      if (config.timeout_mins === 0) lock(); // "Always ask": lock as soon as admin is left
    }
    if (key !== current?.key) setPrevious(current?.key ?? null);
    setSelected(key);
  }, [views, current, ensureUnlocked, touch, lock, config.timeout_mins]);

  if (!user) return status?.needs_setup && !skippedSetup ? <StaffSetupScreen onSkip={() => setSkippedSetup(true)} /> : <LoginScreen />;

  return (
    <div className="h-app flex flex-col overflow-hidden bg-surface">
      <TopBar items={views.map(v => ({ key: v.key, label: v.label, locked: !!v.adminLocked }))} active={current?.key ?? ''} onSelect={k => { void select(k); }} />
      <OfflineBar />
      <PlanGraceBar />
      <main className="flex-1 overflow-hidden">
        {blocked ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-white font-semibold text-sm">This area is locked</p>
            <p className="text-zinc-500 text-xs">Enter the admin PIN to continue.</p>
            <button type="button" className="btn btn-brand" onClick={() => { void ensureUnlocked(); }}>Enter PIN</button>
          </div>
        ) : current ? (
          <PreviousViewContext.Provider value={previous}><ScreenBoundary resetKey={current.key}><Suspense fallback={<PageSpinner />}><current.Component /></Suspense></ScreenBoundary></PreviousViewContext.Provider>
        ) : (
          <EmptyState title="No screens are available for your account right now" hint="Some screens are switched off for this restaurant. Contact support if this is a mistake." />
        )}
      </main>
      <WelcomePopup />
      <LeakAlerts />
      <PlanEndedScreen />
    </div>
  );
}
