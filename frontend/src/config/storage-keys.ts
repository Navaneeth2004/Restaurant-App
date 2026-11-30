export const STORAGE = {
  theme: 'pos_theme',
  settingsCache: 'pos_settings_cache',
  adminLockLocked: 'pos_admin_locked',
  staffUser: 'pos_user',
  staffStartedAt: 'pos_session_started_at',
  staffSession: 'pos_session_token',
  planEndedSeen: 'pos_plan_ended_seen',
  /** The id of THIS browser tab's root console login (sessionStorage: a new tab never has it). */
  rootTab: 'pos_root_tab',
} as const;
