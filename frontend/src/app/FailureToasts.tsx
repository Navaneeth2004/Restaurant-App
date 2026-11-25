import { useEffect } from 'react';
import type { FailureDetail } from 'api/http';
import { WINDOW_EVENTS } from 'config/events';
import { useToast } from 'state/toast/useToast';

/** Turns the http client's 403 `forbidden`, `feature_disabled` and `subscription_ended` events into a toast (the user stays logged in). */
export default function FailureToasts() {
  const toast = useToast();
  useEffect(() => {
    const onForbidden = (): void => toast('You do not have permission to do that.', 'error');
    const withMessage = (fallback: string) => (e: Event): void => {
      toast((e as CustomEvent<FailureDetail>).detail?.message || fallback, 'error');
    };
    const onFeatureOff = withMessage('This feature is not available right now.');
    const onPlanEnded = withMessage('Your plan has ended, so this restaurant is read-only.');
    window.addEventListener(WINDOW_EVENTS.forbidden, onForbidden);
    window.addEventListener(WINDOW_EVENTS.featureDisabled, onFeatureOff);
    window.addEventListener(WINDOW_EVENTS.subscriptionEnded, onPlanEnded);
    return () => {
      window.removeEventListener(WINDOW_EVENTS.forbidden, onForbidden);
      window.removeEventListener(WINDOW_EVENTS.featureDisabled, onFeatureOff);
      window.removeEventListener(WINDOW_EVENTS.subscriptionEnded, onPlanEnded);
    };
  }, [toast]);
  return null;
}
