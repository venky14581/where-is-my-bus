import { expect, test, vi } from 'vitest';
import type { Messaging } from 'firebase-admin/messaging';
import { sendBatch } from './push.js';

test('retry only unavailable devices and remove stale tokens', async () => {
  const send = vi.fn()
    .mockResolvedValueOnce({ responses: [
      { success: true },
      { success: false, error: { code: 'messaging/server-unavailable' } },
      { success: false, error: { code: 'messaging/registration-token-not-registered' } },
    ] })
    .mockResolvedValueOnce({ responses: [{ success: true }] });
  const devices = ['ok', 'busy', 'gone'].map(token => ({ token, ref: { delete: vi.fn().mockResolvedValue(undefined) } }));
  await sendBatch({ sendEachForMulticast: send } as unknown as Messaging, devices,
    { title: 'Bus', body: 'Ready' }, { kind: 'tripStarted' }, async () => {});
  expect(send.mock.calls.map(([msg]) => msg.tokens)).toEqual([['ok', 'busy', 'gone'], ['busy']]);
  expect(devices[2].ref.delete).toHaveBeenCalledOnce();
});
