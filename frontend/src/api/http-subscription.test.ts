import { request } from './http';
import { WINDOW_EVENTS } from 'config/events';

const reply = (status: number, body: unknown) => {
  (global as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({ ok: false, status, json: async () => body });
};
const listen = (name: string) => { const spy = jest.fn(); window.addEventListener(name, spy); return { spy, off: () => window.removeEventListener(name, spy) }; };

test('a refused write after the plan ended fires its own event with the server text and never logs anyone out', async () => {
  reply(403, { error: 'Your plan has ended, so this restaurant is read-only.', code: 'subscription_ended' });
  const ended = listen(WINDOW_EVENTS.subscriptionEnded);
  const lost = listen(WINDOW_EVENTS.deviceLost);
  const staff = listen(WINDOW_EVENTS.staffRequired);
  await request('/categories', { method: 'POST', json: {} }).catch(() => undefined);
  expect(ended.spy).toHaveBeenCalledTimes(1);
  expect((ended.spy.mock.calls[0][0] as CustomEvent).detail.message).toMatch(/read-only/);
  expect(lost.spy).not.toHaveBeenCalled();
  expect(staff.spy).not.toHaveBeenCalled();
  ended.off(); lost.off(); staff.off();
});

test('the customer page (public scope) ignores it', async () => {
  reply(403, { error: 'x', code: 'subscription_ended' });
  const ended = listen(WINDOW_EVENTS.subscriptionEnded);
  await request('/kiosk/t/order', { scope: 'public', method: 'POST', json: {} }).catch(() => undefined);
  expect(ended.spy).not.toHaveBeenCalled();
  ended.off();
});
