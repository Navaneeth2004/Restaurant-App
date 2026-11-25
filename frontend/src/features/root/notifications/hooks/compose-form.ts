import type { NotificationKind } from 'types/core/notifications';
import type { NewNotification } from 'types/office/notifications';

export type AudienceType = 'all' | 'plans' | 'restaurants';
export interface ComposeForm {
  kind: NotificationKind; title: string; body: string; options: string[]; popup: boolean; audienceType: AudienceType; values: string[];
}

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export const EMPTY_COMPOSE: ComposeForm = { kind: 'update', title: '', body: '', options: ['', ''], popup: false, audienceType: 'all', values: [] };

const filled = (options: ReadonlyArray<string>): string[] => options.map(o => o.trim()).filter(Boolean);

/** The reason the notification cannot be sent yet, or null (the server checks again). Same rules as the server. */
export function composeProblem(f: ComposeForm): string | null {
  if (!f.title.trim()) return 'Give it a title.';
  if (f.kind !== 'poll' && !f.body.trim()) return 'Write the message.';
  if (f.kind === 'poll') {
    const options = filled(f.options);
    if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) return `A poll needs ${MIN_OPTIONS} to ${MAX_OPTIONS} options.`;
    if (new Set(options).size !== options.length) return 'Each option must be different.';
  }
  if (f.audienceType !== 'all' && f.values.length === 0) return 'Choose who should get this.';
  return null;
}

export function toInput(f: ComposeForm): NewNotification {
  return {
    kind: f.kind, title: f.title.trim(), body: f.body.trim(), popup: f.popup,
    ...(f.kind === 'poll' ? { options: filled(f.options) } : {}),
    audience: f.audienceType === 'all' ? { type: 'all' } : { type: f.audienceType, values: f.values },
  };
}

/** Adds or removes one value from a list without changing the original. */
export const toggleValue = (values: ReadonlyArray<string>, value: string): string[] =>
  (values.includes(value) ? values.filter(v => v !== value) : [...values, value]);
