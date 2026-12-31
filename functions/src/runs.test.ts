import { beforeEach, expect, test, vi } from 'vitest';
import { runAlert } from './runs.js';

const { row } = vi.hoisted(() => ({ row: new Map<string, unknown>() }));
vi.mock('./app.js', () => {
  const save = (fields: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(fields)) row.set(k, v);
  };
  return { db: {
    doc: () => ({ update: save }),
    runTransaction: async (run: Function) => run({
      get: async () => ({ exists: row.size > 0, get: (key: string) => row.get(key) }),
      set: (_ref: unknown, fields: Record<string, unknown>) => save(fields),
    }),
  } };
});
beforeEach(() => { row.clear(); });

test('retry interrupted delivery once, suppress completed alerts', async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const at = new Date().toISOString();
  await expect(runAlert('a', at, send)).rejects.toThrow('offline');
  expect(row.get('state')).toBe('failed');
  await runAlert('a', at, send);
  await runAlert('a', at, send);
  expect(row.get('state')).toBe('completed');
  expect(send).toHaveBeenCalledTimes(2);
});

test('do not send an old breakdown alert', async () => {
  const send = vi.fn();
  await runAlert('a', new Date(Date.now() - 16 * 60_000).toISOString(), send);
  expect(send).not.toHaveBeenCalled();
  expect(row.get('state')).toBe('expired');
});
