import { createHmac } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { razorpayWebhook, recoverOrder } from './bookings.js';

const { docs, writes } = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  writes: [] as string[],
}));

vi.mock('./app.js', () => ({
  app: {},
  db: {
    doc: (path: string) => path,
    runTransaction: async (run: Function) => run({
      get: async (path: string) => ({
        exists: docs.has(path), ref: path, get: (key: string) => docs.get(path)?.[key],
      }),
      set: (path: string, row: Record<string, unknown>) => docs.set(path, row),
      update: (path: string, row: Record<string, unknown>) => {
        writes.push(path);
        docs.set(path, { ...docs.get(path), ...row });
      },
    }),
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  docs.clear();
  writes.length = 0;
});

async function notify(event: string) {
  const payload = { payment: { entity: { id: 'pay_1' } }, refund: { entity: { payment_id: 'pay_1' } } };
  const body = { event, payload };
  const rawBody = Buffer.from(JSON.stringify(body));
  const get = () => createHmac('sha256', 'fixture').update(rawBody).digest('hex');
  const sendStatus = vi.fn();
  await razorpayWebhook({ rawBody, method: 'POST', body, get } as never, { sendStatus } as never);
  expect(sendStatus).toHaveBeenCalledWith(204);
}

test('gateway redelivery issues one ticket and returns the seat only once', async () => {
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'fixture');
  vi.stubEnv('RAZORPAY_KEY_ID', 'test');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'test');
  docs.set('paymentOrders/order_1', { amount: 2500, bookingId: 'b' });
  docs.set('bookings/b', {
    'payment.orderId': 'order_1', status: 'pendingPayment', tripId: 't',
    expiresAt: { toMillis: () => Date.now() + 60_000 },
  });
  const charge = { id: 'pay_1', order_id: 'order_1', currency: 'INR', amount: 2500, status: 'captured', amount_refunded: 0 };
  vi.stubGlobal('fetch', async () => Response.json(charge));
  await notify('payment.captured');
  const ticket = docs.get('bookings/b')?.ticketToken;
  expect(ticket).toBeTruthy();
  await notify('payment.captured');
  expect(docs.get('bookings/b')?.ticketToken).toBe(ticket);
  charge.status = 'refunded';
  charge.amount_refunded = charge.amount;
  await notify('refund.processed');
  await notify('refund.processed');
  expect(docs.get('bookings/b')?.status).toBe('cancelled');
  expect(docs.get('paymentEvents/pay_1')?.state).toBe('refunded');
  expect(writes).toEqual(['bookings/b', 'bookings/b', 'trips/t']);
});

test.each([
  ['pendingPayment', 'order_1', 'paid'],
  ['expired', 'order_1', 'review'],
  ['pendingPayment', 'order_2', 'review'],
])('recovery with %s and current order %s yields %s', async (status, current, expected) => {
  vi.stubEnv('RAZORPAY_KEY_ID', 'test');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'test');
  docs.set('paymentOrders/order_1', { amount: 2500, bookingId: 'b' });
  docs.set('bookings/b', {
    'payment.orderId': current, status, tripId: 't',
    expiresAt: { toMillis: () => Date.now() + 60_000 },
  });
  const charge = { id: 'pay_1', order_id: 'order_1', currency: 'INR', amount: 2500, status: 'captured', amount_refunded: 0 };
  vi.stubGlobal('fetch', async () => Response.json({ items: [charge] }));
  expect(await recoverOrder('order_1')).toBe(true);
  await recoverOrder('order_1');
  expect(docs.get('paymentEvents/pay_1')?.state).toBe(expected);
  expect(writes).toEqual(expected === 'paid' ? ['bookings/b'] : []);
});

test('a gateway outage leaves the order available for a later lookup', async () => {
  vi.stubEnv('RAZORPAY_KEY_ID', 'test');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'test');
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ items: [] })));
  await expect(recoverOrder('order_1')).rejects.toThrow('503');
  expect(await recoverOrder('order_1')).toBe(false);
  expect(writes).toEqual([]);
  expect(docs.size).toBe(0);
});

test('unverified webhooks cannot trigger a provider request or booking change', async () => {
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'fixture');
  const gateway = vi.fn();
  vi.stubGlobal('fetch', gateway);
  const sendStatus = vi.fn();
  await razorpayWebhook({
    method: 'POST', rawBody: Buffer.from('{}'), get: () => 'invalid',
    body: { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1' } } } },
  } as never, { sendStatus } as never);
  expect(sendStatus).toHaveBeenCalledWith(401);
  expect(gateway).not.toHaveBeenCalled();
  expect(writes).toEqual([]);
});
