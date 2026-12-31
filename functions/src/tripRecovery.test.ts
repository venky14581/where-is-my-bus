import { expect, test, vi } from 'vitest';
import { mirrorTripEnd } from './mirror.js';

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock('firebase-admin/database', () => ({
  getDatabaseWithUrl: () => ({ ref: () => ({ get: async () => null, transaction }) }),
}));

test('end synchronization only closes the corresponding older live record', async () => {
  const fields = { status: 'ended', busId: 'bus', endedAt: { toMillis: () => 100 } };
  const current = { exists: true, get: (key: keyof typeof fields) => fields[key] };
  const after = { ...current, ref: { get: async () => current } };
  await mirrorTripEnd.run({ data: { after }, params: { tripId: 'a' } } as never);
  const update = transaction.mock.calls[0][0];
  const bus = { tripId: 'a', lat: 11, updatedAt: 90, status: 'offline' };
  expect(update(bus)).toEqual({ ...bus, updatedAt: 100, status: 'ended' });
  expect(update({ ...bus, tripId: 'b' })).toBeUndefined();
  expect(update({ ...bus, updatedAt: 110 })).toBeUndefined();
  expect(update({ ...bus, status: 'ended' })).toBeUndefined();
  fields.status = 'running';
  await mirrorTripEnd.run({ data: { after: { ...after, get: () => 'ended' } }, params: { tripId: 'a' } } as never);
  expect(transaction).toHaveBeenCalledOnce();
});
