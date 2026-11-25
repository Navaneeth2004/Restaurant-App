import type { NotificationKind } from 'types/core/notifications';

/** Root console: notifications written for restaurants. */
export type Audience = { type: 'all' } | { type: 'plans' | 'restaurants'; values: string[] };
export interface NewNotification { kind: NotificationKind; title: string; body: string; options?: string[]; popup?: boolean; audience: Audience }

export interface RootPoll {
  options: string[]; closed: boolean; counts: { label: string; votes: number }[];
  /** Only in the detail view. */
  voters?: { restaurant: string; option: string; voted_by: string | null; at: string }[];
}
export interface RootNotification {
  id: number; kind: NotificationKind; title: string; body: string; popup: boolean; created_at: string;
  audience: string; recipients: number; read_count: number; poll: RootPoll | null;
}
