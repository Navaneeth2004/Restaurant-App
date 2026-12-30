import { buildUrl, request } from '../http';
import { ensureRootTab } from 'lib/browser/root-tab';
import type { AuditFilter } from 'types/office/audit';
import type {
  AuditRow, BackupCopy, CreatedRestaurant, FeatureAdmin, NewRestaurantInput, RestaurantDetail, RestaurantPatch, RestaurantSummary, RootConfig, RootOverview,
  ServerBackups, Subscription, SubscriptionInput, TicketDetail, TicketFilter, TicketRow,
} from 'types/office/root';
import type { TicketStatus } from 'types/office/support';

/** Root console (platform operator). Its own cookie plus this tab's id; a 401 here fires `root-auth-lost` (see api/http.ts). */
const get = <T>(path: string, query?: Record<string, string>, signal?: AbortSignal) => request<T>(`/root${path}`, { scope: 'root', query, signal });
const send = <T>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', json?: unknown) => request<T>(`/root${path}`, { scope: 'root', method, json });

/** Sign-in has two steps: email + password (a code is emailed), then the code. The code step also names this tab. */
export const rootLogin = (email: string, password: string) => send<{ needs_code: boolean; email: string }>('/login', 'POST', { email, password });
export const rootVerify = (email: string, code: string) => { ensureRootTab(); return send<{ email: string }>('/login/verify', 'POST', { email, code }); };
export const rootLogout = () => send<{ success: boolean }>('/logout', 'POST');
/** Never a 401: `email` is null when nobody is signed in (so a signed-out start leaves no error in the browser console). */
export const rootMe = (signal?: AbortSignal) => get<{ email: string | null }>('/me', undefined, signal);
export const rootConfig = (signal?: AbortSignal) => get<RootConfig>('/config', undefined, signal);
export const rootOverview = (signal?: AbortSignal) => get<RootOverview>('/overview', undefined, signal);
export const serverBackups = (signal?: AbortSignal) => get<ServerBackups>('/backups', undefined, signal);
export const runServerBackup = () => send<ServerBackups>('/backups/run', 'POST');
export const restaurantCopies = (id: string, signal?: AbortSignal) => get<BackupCopy[]>(`/restaurants/${id}/backups`, undefined, signal);
/** Puts ONE restaurant back from a server copy (asks for the root password again; everyone of that restaurant is signed out). */
export const restoreFromCopy = (id: string, copy: string) => send<{ success: boolean }>(`/restaurants/${id}/restore-backup`, 'POST', { copy });
/** Typing the root password again opens a short window for the dangerous actions (suspend, plan changes, owner password …). */
export const confirmRootPassword = (password: string) => send<{ success: boolean; minutes: number }>('/confirm', 'POST', { password });

const auditFilter = (f: Pick<AuditFilter, 'q' | 'source'>): Record<string, string> => ({ ...(f.q ? { q: f.q } : {}), ...(f.source !== 'all' ? { source: f.source } : {}) });
export const rootAudit = (f: AuditFilter, signal?: AbortSignal) =>
  get<AuditRow[]>('/audit', { limit: String(f.limit), offset: String(f.offset), ...auditFilter(f) }, signal);
/** How many entries the same search matches (for the page numbers). */
export const rootAuditCount = (f: Pick<AuditFilter, 'q' | 'source'>, signal?: AbortSignal) => get<{ total: number }>('/audit/count', auditFilter(f), signal);

export const listRestaurants = (signal?: AbortSignal) => get<RestaurantSummary[]>('/restaurants', undefined, signal);
export const getRestaurant = (id: string, signal?: AbortSignal) => get<RestaurantDetail>(`/restaurants/${id}`, undefined, signal);
export const createRestaurant = (body: NewRestaurantInput) => send<CreatedRestaurant>('/restaurants', 'POST', body);
export const patchRestaurant = (id: string, body: RestaurantPatch) => send<RestaurantDetail>(`/restaurants/${id}`, 'PATCH', body);
export const suspendRestaurant = (id: string, reason: string) => send<{ success: boolean }>(`/restaurants/${id}/suspend`, 'POST', { reason });
/** Also reopens a closed account. */
export const activateRestaurant = (id: string) => send<{ success: boolean }>(`/restaurants/${id}/activate`, 'POST');
/** Confirms the owner's email by hand (a sign-up that never got its code): the restaurant opens. */
export const verifyRestaurantOwner = (id: string) => send<{ success: boolean }>(`/restaurants/${id}/verify-owner`, 'POST');
export const revokeRestaurantDevices = (id: string) => send<{ success: boolean; revoked: number }>(`/restaurants/${id}/revoke-devices`, 'POST');
/** Empty password = the server generates one and returns it (shown once). */
export const resetOwnerPassword = (id: string, password?: string) => send<{ success: boolean; temp_password: string | null }>(`/restaurants/${id}/owner-password`, 'POST', password ? { password } : {});
export const deleteRestaurant = (id: string, confirmName: string, password: string) => send<{ success: boolean }>(`/restaurants/${id}`, 'DELETE', { confirm_name: confirmName, password });

/** Subscriptions and feature switches: what each kind of customer may use. */
export const getFeatureAdmin = (signal?: AbortSignal) => get<FeatureAdmin>('/features', undefined, signal);
/** `notify` (default on) also writes a notification for every restaurant (it includes the message). */
export const setFeatureSwitch = (feature: string, off: boolean, message: string, notify = true) =>
  send<{ success: boolean }>(`/features/${encodeURIComponent(feature)}`, 'PUT', { off, message, notify });
export const listSubscriptions = (signal?: AbortSignal) => get<Subscription[]>('/subscriptions', undefined, signal);
export const createSubscription = (body: SubscriptionInput) => send<Subscription>('/subscriptions', 'POST', body);
export const updateSubscription = (slug: string, body: SubscriptionInput) => send<Subscription>(`/subscriptions/${encodeURIComponent(slug)}`, 'PUT', body);
/** Needs the root password again. */
export const deleteSubscription = (slug: string, password: string) => send<{ success: boolean }>(`/subscriptions/${encodeURIComponent(slug)}`, 'DELETE', { password });

const ticketQuery = (f: TicketFilter): Record<string, string> => ({
  ...(f.status !== 'all' ? { status: f.status } : {}), ...(f.severity ? { severity: f.severity } : {}), ...(f.q ? { q: f.q } : {}), ...(f.restaurant ? { restaurant: f.restaurant } : {}),
});
/** One page of tickets (`page` = how many and from where); without it the server's default size is used. */
export const listTickets = (f: TicketFilter, signal?: AbortSignal, page?: { limit: number; offset: number }) =>
  get<TicketRow[]>('/tickets', { ...ticketQuery(f), ...(page ? { limit: String(page.limit), offset: String(page.offset) } : {}) }, signal);
/** How many tickets the same filter matches (for the page numbers). */
export const countTickets = (f: TicketFilter, signal?: AbortSignal) => get<{ total: number }>('/tickets/count', ticketQuery(f), signal);
export const getTicket = (id: number, signal?: AbortSignal) => get<TicketDetail>(`/tickets/${id}`, undefined, signal);
export const updateTicket = (id: number, body: { status: TicketStatus; root_note: string }) => send<{ success: boolean }>(`/tickets/${id}`, 'PATCH', body);
/** An <img> URL: the browser sends the root cookie itself (the server lets the cookie alone open a screenshot). */
export const ticketScreenshotUrl = (id: number): string => buildUrl(`/root/tickets/${id}/screenshot`);
