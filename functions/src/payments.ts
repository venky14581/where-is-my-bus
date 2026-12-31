import { createHmac } from 'node:crypto';
import { sameToken } from './booking.js';

export function validWebhook(raw: Buffer, signature: string, secret: string) {
  return !!secret && sameToken(createHmac('sha256', secret).update(raw).digest('hex'), signature);
}

export interface Charge {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  amount_refunded: number;
}

export function matchesOrder(charge: Charge, orderId: string, amount: number) {
  return charge.order_id === orderId && charge.currency === 'INR' &&
    Number.isSafeInteger(amount) && amount > 0 && charge.amount === amount;
}

export function settlement(charge: Charge, order: { amount: number; id: string },
  booking: { orderId?: string; paymentId?: string; status?: string; expires?: number }, now: number) {
  if (!matchesOrder(charge, order.id, order.amount)) return 'review';
  const linked = booking.orderId === order.id && (!booking.paymentId || booking.paymentId === charge.id);
  const reserved = linked && booking.status === 'pendingPayment';
  const paid = linked && booking.status === 'confirmed' && booking.paymentId === charge.id;
  if (charge.status === 'refunded' && charge.amount_refunded === order.amount) {
    return reserved || paid ? 'release' : 'refunded';
  }
  if (charge.status !== 'captured' || charge.amount_refunded !== 0) return 'review';
  if (paid || (linked && booking.status === 'used' && booking.paymentId === charge.id)) return 'record';
  if (reserved && (booking.expires ?? 0) > now) return 'confirm';
  return 'review';
}
