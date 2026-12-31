import { FieldValue, Timestamp } from 'firebase-admin/firestore';

import { db } from './app.js';

/** Long past any retry; a TTL policy on expireAt deletes the marker then. */
const KEEP_MS = 7 * 24 * 3600_000;

/**
 * Triggers are delivered at least once, so the same trip start or report can
 * arrive twice. Claims [key] for this run; false means another run already
 * handled it. Keyed by what happened, not by event ID, so it holds however
 * the duplicate arrives.
 */
export async function claim(key: string): Promise<boolean> {
  try {
    await db.doc(`functionRuns/${key}`).create({
      at: FieldValue.serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + KEEP_MS),
    });
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 6) return false; // ALREADY_EXISTS
    throw e;
  }
}

// A lease lets a retried trigger recover after an interrupted invocation.
// A completed marker (including legacy claims) suppresses duplicate events.
export async function runAlert(key: string, occurred: string, work: () => Promise<void>) {
  const ref = db.doc(`functionRuns/${key}`);
  const acquired = await db.runTransaction(async tx => {
    const previous = await tx.get(ref);
    if (previous.exists && !['processing', 'failed'].includes(previous.get('state'))) return false;
    const now = Date.now();
    if (previous.get('leaseUntil')?.toMillis() > now) throw new Error('Alert in progress');
    if (now - Date.parse(occurred) > 15 * 60_000) {
      tx.set(ref, { state: 'expired', expireAt: Timestamp.fromMillis(now + KEEP_MS) });
      return false;
    }
    tx.set(ref, {
      state: 'processing', at: FieldValue.serverTimestamp(),
      leaseUntil: Timestamp.fromMillis(now + 120_000),
      expireAt: Timestamp.fromMillis(now + KEEP_MS),
      attempts: FieldValue.increment(1),
    }, { merge: true });
    return true;
  });
  if (!acquired) return;
  try {
    await work();
    await ref.update({ state: 'completed', leaseUntil: null });
  } catch (error) {
    await ref.update({ state: 'failed', leaseUntil: null });
    throw error;
  }
}
