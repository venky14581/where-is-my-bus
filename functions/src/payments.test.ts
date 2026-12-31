import { createHmac } from 'node:crypto';
import { expect, test } from 'vitest';
import { settlement, validWebhook } from './payments.js';

const order = { id: 'order_a', amount: 1200 };
const captured = { id: 'pay_a', order_id: order.id, amount: 1200, amount_refunded: 0, status: 'captured', currency: 'INR' };
const pending = { orderId: order.id, status: 'pendingPayment', expires: 100 };
const paid = { ...pending, status: 'confirmed', paymentId: captured.id };
const refund = { ...captured, status: 'refunded', amount_refunded: 1200 };

test('signature covers the original bytes and requires a configured secret', () => {
  const raw = Buffer.from('{ "event": "payment.captured" }');
  const sig = createHmac('sha256', 'test').update(raw).digest('hex');
  expect(validWebhook(raw, sig, 'test')).toBe(true);
  expect(validWebhook(Buffer.from('{}'), sig, 'test')).toBe(false);
  expect(validWebhook(raw, sig, '')).toBe(false);
});
test('capture confirms once and never renews a ticket', () => {
  expect(settlement(captured, order, pending, 99)).toBe('confirm');
  expect(settlement(captured, order, paid, 101)).toBe('record');
  expect(settlement(captured, order, { ...paid, status: 'used' }, 101)).toBe('record');
});
test('late or superseded orders require review', () => {
  expect(settlement(captured, order, pending, 100)).toBe('review');
  expect(settlement(captured, order, { ...pending, orderId: 'order_b' }, 10)).toBe('review');
  expect(settlement(captured, order, { ...pending, status: 'cancelled' }, 10)).toBe('review');
});
test('incorrect amount, currency, authorization or partial refund cannot issue tickets', () => {
  for (const patch of [{ amount: 1199 }, { currency: 'USD' }, { status: 'authorized' }, { amount_refunded: 1 }]) {
    expect(settlement({ ...captured, ...patch }, order, pending, 10)).toBe('review');
  }
});
test('full refunds release matching unused seats only', () => {
  expect(settlement(refund, order, paid, 110)).toBe('release');
  expect(settlement(refund, order, { ...paid, status: 'used' }, 110)).toBe('refunded');
  expect(settlement(refund, order, { ...paid, status: 'cancelled' }, 110)).toBe('refunded');
  expect(settlement(refund, order, { ...paid, paymentId: 'pay_b' }, 110)).toBe('refunded');
});
