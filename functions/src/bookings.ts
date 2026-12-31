// Evening seat booking (Module 10). Students without a pass for a route book
// a spare seat on its evening bus and pay per ride. Booking times, seat
// counts and payment are checked here, never only in the app, and seat
// counts change only in transactions (per project spec).

import { FieldValue, Timestamp, type DocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

import { randomUUID } from 'node:crypto';
import { validWebhook, settlement, matchesOrder, type Charge } from './payments.js';
import { db } from './app.js';
import { passIsCurrent } from './boarding.js';
import {
  PAYMENT_MINUTES,
  bookingIdFor,
  bookingSettingsOf,
  bookingWindow,
  dayAfter,
  eveningSchedule,
  holdsSeat,
  newTicketToken,
  razorpaySignatureValid,
  spareSeats,
} from './booking.js';
import { countPassHolders } from './holds.js';
import { campusDate } from './missedBus.js';

const TIME_ZONE = 'Asia/Kolkata';

/**
 * Demo payments stand in for a gateway, on the emulators only, so a real
 * project never gives away seats for nothing.
 */
const demoPayments = () => process.env.FUNCTIONS_EMULATOR === 'true';

/** Razorpay test or live keys, from the functions' environment (never committed). */
function razorpayKeys(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}

/** Creates a Razorpay order for [amountRupees]; Razorpay counts in paise. */
async function razorpayOrder(keys: { keyId: string; keySecret: string }, amountRupees: number, receipt: string): Promise<string> {
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt: receipt.slice(-40) }),
  });
  if (!response.ok) throw new Error(`Razorpay order failed: ${response.status}`);
  return ((await response.json()) as { id: string }).id;
}

// ---------------------------------------------------------------------------
// Evening trips

/**
 * Creates the evening trips for [now]'s date (if still to leave) and the
 * next day, one per bus with a route, so booking can open the evening
 * before. Safe to run any number of times.
 */
export async function scheduleEveningTrips(now: Date): Promise<string[]> {
  const settings = bookingSettingsOf((await db.doc('settings/booking').get()).data());
  const [buses, routes] = await Promise.all([db.collection('buses').get(), db.collection('routes').get()]);
  const routeById = new Map(routes.docs.map((r) => [r.id, r]));
  const created: string[] = [];
  const today = campusDate(now);
  for (const date of [today, dayAfter(today)]) {
    const schedule = eveningSchedule(date, settings);
    if (schedule.departsAt <= now) continue;
    for (const bus of buses.docs) {
      const routeId = bus.get('routeId');
      const route = typeof routeId === 'string' ? routeById.get(routeId) : undefined;
      if (!route) continue;
      const ref = db.doc(`trips/${date}_${bus.id}_fromCampus`);
      if ((await ref.get()).exists) continue;
      const fare = route.get('guestFare');
      try {
        await ref.create({
          busId: bus.id,
          routeId,
          driverId: bus.get('driverId') ?? null,
          date,
          direction: 'fromCampus',
          status: 'scheduled',
          startedAt: null,
          endedAt: null,
          departsAt: Timestamp.fromDate(schedule.departsAt),
          bookingOpensAt: Timestamp.fromDate(schedule.bookingOpensAt),
          bookingClosesAt: Timestamp.fromDate(schedule.bookingClosesAt),
          capacity: typeof bus.get('capacity') === 'number' ? bus.get('capacity') : 0,
          passHolders: await countPassHolders(routeId, now),
          altHeld: 0,
          seatsBooked: 0,
          notRiding: 0,
          // Fixed when the trip is made, so a fare change does not alter
          // what a student was quoted.
          guestFare: typeof fare === 'number' ? fare : null,
        });
        created.push(ref.id);
      } catch (e) {
        if ((e as { code?: number }).code !== 6) throw e; // made by a parallel run
      }
    }
  }
  return created;
}

/** Hourly, so a changed opening time or a new bus is picked up the same day. */
export const createEveningTrips = onSchedule({ schedule: 'every 60 minutes', timeZone: TIME_ZONE }, async () => {
  const created = await scheduleEveningTrips(new Date());
  if (created.length) logger.info('Evening trips created', { created });
});

// ---------------------------------------------------------------------------
// Bookings

/** Gives back an unpaid or paid booking's seat. Reads, then writes. */
function releaseSeat(tx: Transaction, booking: DocumentSnapshot, status: 'cancelled' | 'expired') {
  tx.update(booking.ref, { status, endedAt: FieldValue.serverTimestamp() });
  tx.update(db.doc(`trips/${booking.get('tripId')}`), { seatsBooked: FieldValue.increment(-1) });
}

function expired(booking: DocumentSnapshot, now: Date): boolean {
  const until = booking.get('expiresAt') as Timestamp | undefined;
  return booking.get('status') === 'pendingPayment' && until !== undefined && until.toDate() <= now;
}

export type BookResult =
  | 'booked'
  | 'alreadyBooked'
  | 'full'
  | 'notOpen'
  | 'closed'
  | 'passCovers'
  | 'noGuestSeats'
  | 'badStop'
  | 'paymentsUnavailable';

/**
 * Book a seat on an evening trip, getting off at [stopId]. The seat is kept
 * for PAYMENT_MINUTES while the student pays.
 */
export const bookSeat = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  if (request.auth?.token.email_verified !== true) throw new HttpsError('permission-denied', 'Verify your email first.');
  const { tripId, stopId } = request.data ?? {};
  if (typeof tripId !== 'string' || typeof stopId !== 'string') throw new HttpsError('invalid-argument', 'Which bus and stop?');
  const now = new Date();
  const answer = (result: BookResult, extra: Record<string, unknown> = {}) => ({ result, ...extra });

  const [student, tripSnap] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`trips/${tripId}`).get()]);
  if (student.get('role') !== 'student') throw new HttpsError('permission-denied', 'Only students can book seats.');
  if (!tripSnap.exists || tripSnap.get('direction') !== 'fromCampus' || !tripSnap.get('bookingClosesAt')) {
    throw new HttpsError('not-found', 'No bookable evening bus.');
  }
  const status = tripSnap.get('status');
  const window = bookingWindow(now, tripSnap.get('bookingOpensAt').toDate(), tripSnap.get('bookingClosesAt').toDate());
  if (window === 'notYet') return answer('notOpen');
  if (window === 'closed' || (status !== 'scheduled' && status !== 'running')) return answer('closed');

  const routeId = tripSnap.get('routeId') as string;
  // Pass holders of this route ride free and already have a seat.
  if (student.get('routeId') === routeId && passIsCurrent({
    passValid: student.get('passValid') === true,
    passValidUntil: typeof student.get('passValidUntil') === 'string' ? student.get('passValidUntil') : null,
  }, now)) return answer('passCovers');
  const fare = tripSnap.get('guestFare');
  if (typeof fare !== 'number') return answer('noGuestSeats');
  const route = await db.doc(`routes/${routeId}`).get();
  const stopIds = (route.get('stopIds') as string[] | undefined) ?? [];
  // Evening buses leave campus (the last stop) and drop along the way.
  if (!stopIds.includes(stopId) || stopId === stopIds.at(-1)) return answer('badStop');

  const keys = razorpayKeys();
  const mode = fare === 0 ? 'free' : demoPayments() ? 'demo' : keys ? 'razorpay' : null;
  if (!mode) return answer('paymentsUnavailable');

  const bookingId = bookingIdFor(tripId, uid);
  const attempt = randomUUID();
  const bookingRef = db.doc(`bookings/${bookingId}`);
  const tripRef = tripSnap.ref;
  const result = await db.runTransaction(async (tx): Promise<BookResult> => {
    const [trip, existing] = await Promise.all([tx.get(tripRef), tx.get(bookingRef)]);
    if (existing.exists && holdsSeat(existing.get('status')) && !expired(existing, now)) return 'alreadyBooked';
    const free = spareSeats({
      capacity: trip.get('capacity') ?? 0,
      passHolders: trip.get('passHolders') ?? 0,
      notRiding: trip.get('notRiding') ?? 0,
      altHeld: trip.get('altHeld') ?? 0,
      seatsBooked: trip.get('seatsBooked') ?? 0,
    });
    // An unpaid booking that timed out gives its seat to this new one.
    const reusesSeat = existing.exists && expired(existing, now);
    if (!reusesSeat && free <= 0) return 'full';
    const confirmed = mode === 'free';
    tx.set(bookingRef, {
      tripId,
      uid,
      name: String(student.get('name') ?? ''),
      routeId,
      busId: trip.get('busId'),
      date: trip.get('date'),
      departsAt: trip.get('departsAt'),
      stopId,
      fare,
      status: confirmed ? 'confirmed' : 'pendingPayment',
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(now.getTime() + PAYMENT_MINUTES * 60_000),
      ...(confirmed ? { ticketToken: newTicketToken(), paidAt: FieldValue.serverTimestamp() } : {}),
      payment: mode === 'razorpay' ? { mode, attempt } : { mode },
    });
    if (!reusesSeat) tx.update(tripRef, { seatsBooked: FieldValue.increment(1) });
    return 'booked';
  });
  if (result !== 'booked') return answer(result, result === 'alreadyBooked' ? { bookingId } : {});

  if (mode === 'razorpay') {
    try {
      const orderId = await razorpayOrder(keys!, fare, bookingId);
      // Kept so the app can reopen checkout if the student comes back to pay.
      const attached = await db.runTransaction(async tx => {
        const current = await tx.get(bookingRef);
        if (current.get('payment.attempt') !== attempt || current.get('status') !== 'pendingPayment') return false;
        tx.create(db.doc(`paymentOrders/${orderId}`), {
          bookingId, amount: Math.round(fare * 100),
          checkAt: Timestamp.now(), expiresAt: current.get('expiresAt'),
        });
        tx.update(bookingRef, { 'payment.orderId': orderId, 'payment.keyId': keys!.keyId, 'payment.amountPaise': Math.round(fare * 100) });
        return true;
      });
      if (!attached) return answer('paymentsUnavailable');
      return answer('booked', { bookingId, fare, payment: { mode, keyId: keys!.keyId, orderId, amountPaise: Math.round(fare * 100) } });
    } catch (e) {
      logger.error('Razorpay order failed', e);
      await db.runTransaction(async (tx) => {
        const booking = await tx.get(bookingRef);
        if (booking.get('payment.attempt') === attempt && booking.get('status') === 'pendingPayment') releaseSeat(tx, booking, 'cancelled');
      });
      return answer('paymentsUnavailable');
    }
  }
  return answer('booked', { bookingId, fare, payment: { mode } });
});

export type PayResult = 'confirmed' | 'expired' | 'invalidPayment' | 'notPending';

/** The student paid: check the proof, then issue the ticket. */
export const payBooking = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const { bookingId, demo, razorpayPaymentId, razorpaySignature } = request.data ?? {};
  if (typeof bookingId !== 'string') throw new HttpsError('invalid-argument', 'Which booking?');
  const now = new Date();
  const ref = db.doc(`bookings/${bookingId}`);
  let charge: Charge | undefined;
  if (typeof razorpayPaymentId === 'string' && typeof razorpaySignature === 'string') {
    const saved = await ref.get();
    const keys = razorpayKeys();
    const order = saved.get('payment.orderId');
    if (saved.get('uid') !== uid || !keys || typeof order !== 'string' ||
        !razorpaySignatureValid(order, razorpayPaymentId, razorpaySignature, keys.keySecret)) {
      return { result: 'invalidPayment' };
    }
    charge = await fetchCharge(razorpayPaymentId);
  }
  const result = await db.runTransaction(async (tx): Promise<PayResult> => {
    const booking = await tx.get(ref);
    if (!booking.exists || booking.get('uid') !== uid) throw new HttpsError('not-found', 'No such booking.');
    if (booking.get('status') === 'confirmed') return 'confirmed';
    if (booking.get('status') !== 'pendingPayment') return 'notPending';
    if (expired(booking, now)) {
      releaseSeat(tx, booking, 'expired');
      return 'expired';
    }
    const mode = booking.get('payment.mode');
    let payment: Record<string, unknown>;
    if (mode === 'demo' && demo === true && demoPayments()) {
      payment = { mode };
    } else if (mode === 'razorpay' && typeof razorpayPaymentId === 'string' && typeof razorpaySignature === 'string') {
      const keys = razorpayKeys();
      const orderId = booking.get('payment.orderId');
      if (!keys || typeof orderId !== 'string' || !razorpaySignatureValid(orderId, razorpayPaymentId, razorpaySignature, keys.keySecret)) {
        return 'invalidPayment';
      }
      if (!charge || charge.status !== 'captured' || charge.amount_refunded !== 0 ||
          !matchesOrder(charge, orderId, booking.get('payment.amountPaise'))) return 'invalidPayment';
      payment = { ...booking.get('payment'), paymentId: razorpayPaymentId };
    } else {
      return 'invalidPayment';
    }
    tx.update(ref, { status: 'confirmed', paidAt: FieldValue.serverTimestamp(), ticketToken: newTicketToken(), payment });
    return 'confirmed';
  });
  return { result };
});

/**
 * The student no longer wants an unpaid booking. Paid seats are refunded by
 * the transport office, so they are not cancelled here.
 */
export const cancelBooking = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const bookingId = request.data?.bookingId;
  if (typeof bookingId !== 'string') throw new HttpsError('invalid-argument', 'Which booking?');
  const result = await db.runTransaction(async (tx) => {
    const booking = await tx.get(db.doc(`bookings/${bookingId}`));
    if (!booking.exists || booking.get('uid') !== uid) throw new HttpsError('not-found', 'No such booking.');
    if (booking.get('status') === 'confirmed') return 'paid';
    if (booking.get('status') !== 'pendingPayment') return 'none';
    releaseSeat(tx, booking, 'cancelled');
    return 'cancelled';
  });
  return { result };
});

/** Unpaid bookings past their time give their seats back. Safe to run twice. */
export async function expireUnpaidBookings(now: Date): Promise<number> {
  const due = await db.collection('bookings')
    .where('status', '==', 'pendingPayment')
    .where('expiresAt', '<=', Timestamp.fromDate(now))
    .get();
  let count = 0;
  for (const doc of due.docs) {
    const released = await db.runTransaction(async (tx) => {
      const booking = await tx.get(doc.ref);
      if (!expired(booking, now)) return false;
      releaseSeat(tx, booking, 'expired');
      return true;
    });
    if (released) count++;
  }
  return count;
}

export const expireBookings = onSchedule({ timeoutSeconds: 180, schedule: 'every 5 minutes', timeZone: TIME_ZONE }, async () => {
  const count = await expireUnpaidBookings(new Date());
  if (count) logger.info('Unpaid bookings expired', { count });
  if (!demoPayments() && razorpayKeys()) await checkOrders();

});

async function gatewayGet<T>(path: string): Promise<T> {
  const keys = razorpayKeys();
  if (!keys) throw new Error('Missing payment configuration');
  const auth = Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString('base64');
  const result = await fetch(`https://api.razorpay.com/v1/${path}`, {
    headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) throw new Error(`Payment lookup failed: ${result.status}`);
  return await result.json() as T;
}

async function fetchCharge(id: string): Promise<Charge> {
  if (!/^pay_[a-zA-Z0-9]+$/.test(id)) throw new Error('Invalid payment ID');
  const charge = await gatewayGet<Charge>(`payments/${id}`);
  if (charge.id !== id) throw new Error('Unexpected payment ID');
  return charge;
}

// Read the current gateway state even for delayed or out-of-order notifications.
export const razorpayWebhook = onRequest(async (req, res) => {
  if (req.method !== 'POST') { res.sendStatus(405); return; }
  if (!validWebhook(req.rawBody, req.get('x-razorpay-signature') ?? '', process.env.RAZORPAY_WEBHOOK_SECRET ?? '')) {
    res.sendStatus(401);
    return;
  }
  const event = req.body?.event;
  if (!['payment.captured', 'refund.processed', 'refund.failed'].includes(event)) {
    res.sendStatus(204);
    return;
  }
  const id = event === 'payment.captured' ? req.body.payload?.payment?.entity?.id
    : req.body.payload?.refund?.entity?.payment_id;
  if (typeof id !== 'string' || !/^pay_[a-zA-Z0-9]+$/.test(id)) { res.sendStatus(400); return; }
  const charge = await fetchCharge(id);
  await reconcile(charge, event);
  res.sendStatus(204);
});

async function reconcile(charge: Charge, event: string) {
  const { order_id: orderId, id } = charge;
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId)) return;
  await db.runTransaction(async tx => {
    const order = await tx.get(db.doc(`paymentOrders/${orderId}`));
    // Ignore payments from other applications on this merchant account.
    if (!order.exists) return;
    const bookingId = order.get('bookingId');
    const booking = await tx.get(db.doc(`bookings/${bookingId}`));
    const record = db.doc(`paymentEvents/${id}`);
    const existing = await tx.get(record);
    if (existing.get('state') === 'refunded' || existing.get('refunded') > charge.amount_refunded) return;
    const action = settlement(charge, { id: orderId, amount: order.get('amount') }, {
      orderId: booking.get('payment.orderId'), paymentId: booking.get('payment.paymentId'),
      status: booking.get('status'), expires: booking.get('expiresAt')?.toMillis(),
    }, Date.now());
    if (action === 'confirm') {
      tx.update(booking.ref, { status: 'confirmed', paidAt: FieldValue.serverTimestamp(),
        ticketToken: newTicketToken(), 'payment.paymentId': id });
    }
    if (action === 'release') releaseSeat(tx, booking, 'cancelled');
    const state = action === 'release' || action === 'refunded' ? 'refunded'
      : action === 'review' || event === 'refund.failed' || existing.get('state') === 'review' ? 'review' : 'paid';
    tx.set(record, { state, bookingId, orderId, amount: charge.amount, currency: charge.currency,
      refunded: charge.amount_refunded, updatedAt: FieldValue.serverTimestamp() });
  });
}

// A dropped checkout callback and a missing webhook must not hide a charge.
// Read only orders created by this application, never the merchant's full history.
export async function recoverOrder(orderId: string): Promise<boolean> {
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId)) throw new Error('Invalid order ID');
  const result = await gatewayGet<{ items: Charge[] }>(`orders/${orderId}/payments`);
  let found = false;
  for (const charge of result.items) {
    if (charge.order_id !== orderId || !/^pay_[a-zA-Z0-9]+$/.test(charge.id)) {
      throw new Error('Unexpected order payment');
    }
    if (charge.status !== 'captured' && charge.status !== 'refunded') continue;
    await reconcile(charge, 'order.lookup');
    found = true;
  }
  return found;
}

async function checkOrders() {
  const due = await db.collection('paymentOrders').where('checkAt', '<=', Timestamp.now())
    .orderBy('checkAt').limit(50).get();
  for (let i = 0; i < due.size; i += 5) {
    await Promise.all(due.docs.slice(i, i + 5).map(async order => {
      const now = Date.now();
      const expiry = order.get('expiresAt').toMillis();
      let next: Timestamp | FieldValue;
      try {
        const settled = await recoverOrder(order.id);
        // One final lookup after the hold expires catches late captures.
        next = settled || now >= expiry + 15 * 60_000 ? FieldValue.delete()
          : Timestamp.fromMillis(now < expiry ? now + 60_000 : expiry + 15 * 60_000);
      } catch (error) {
        logger.error('Payment lookup failed', { orderId: order.id, error });
        next = Timestamp.fromMillis(now + 5 * 60_000);
      }
      await order.ref.update({ checkAt: next }, { lastUpdateTime: order.updateTime });
    }));
  }
}
