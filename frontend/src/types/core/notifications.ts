/** `GET /notifications`: what the developer sent to this restaurant. Read state is per restaurant. */
export interface PollView {
  options: string[]; closed: boolean;
  /** Index of this restaurant's vote, or null. */
  my_vote: number | null;
  /** null until this restaurant voted or the poll closed. */
  results: { label: string; votes: number }[] | null;
}
export type NotificationKind = 'update' | 'message' | 'poll';
export interface NotificationItem {
  id: number; kind: NotificationKind; title: string; body: string;
  /** Shown full-screen the first time an admin opens the app. */
  popup: boolean; created_at: string; read: boolean; poll: PollView | null;
}
/** `sender` is the company name root set ("Developer" until then). */
export interface NotificationList { unread: number; sender: string; items: NotificationItem[] }
