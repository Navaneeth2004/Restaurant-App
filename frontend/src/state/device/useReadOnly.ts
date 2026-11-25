import { useDevice } from './useDevice';

/** true while the plan has ended and the server refuses changes (login, tickets and downloads still work). */
export const useReadOnly = (): boolean => useDevice().status?.plan_ended != null;
