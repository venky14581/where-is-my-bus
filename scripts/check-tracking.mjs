// For controlled screen-off testing against the local demo database only.
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { trackingWindow } from './tracking-window.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const [, , bus = 'bus-01', duration = '1200'] = process.argv;
const seconds = Number(duration);
if (!/^[A-Za-z0-9_-]+$/.test(bus) || !Number.isInteger(seconds) || seconds < 10 || seconds > 7200) {
  throw new Error('Use npm run check:tracking -- bus-01 1200 (10 to 7200 seconds).');
}
process.env.FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000';
const projectId = 'demo-whereismybus';
const root = projectId + '-default-rtdb';
const response = await fetch('http://127.0.0.1:4400/emulators', { signal: AbortSignal.timeout(4000) })
  .catch(() => null);
if (!response?.ok || (await response.json()).database?.port !== 9000) {
  console.error('Start the local database first with npm run emulators.');
  process.exit(2);
}
const app = initializeApp({ projectId, databaseURL: 'https://' + root + '.firebaseio.com' });
const live = getDatabase(app).ref('live/' + bus);
const window = trackingWindow(Date.now());
try {
  live.on('value', snap => window.observe(snap.val(), Date.now()));
  console.log('Watching ' + bus + ' for ' + seconds + ' seconds. Keep the trip running.');
  await wait(seconds * 1000);
  const result = window.summary(Date.now());
  console.log(JSON.stringify(result));
  process.exitCode = result.passed ? 0 : 1;
} finally {
  live.off();
  await deleteApp(app);
}
