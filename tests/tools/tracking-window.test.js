import { expect, test } from 'vitest';
import { trackingWindow } from '../../scripts/tracking-window.mjs';

const fix = updatedAt => ({ status: 'running', updatedAt, lat: 11, lng: 76 });

test('normal screen-off updates pass without retaining positions', () => {
  const window = trackingWindow(1000);
  for (let time = 2000; time < 61000; time += 3000) window.observe(fix(time), time);
  expect(window.summary(61000)).toEqual({
    seconds: 60, updates: 20, offline: 0, status: 'running', longestGapSeconds: 3, passed: true,
  });
});

test('reconnects and stale records cannot hide a 30 second gap', () => {
  const window = trackingWindow(1000);
  window.observe(fix(50), 1000);
  window.observe(fix(2000), 2000);
  window.observe(fix(2000), 22000);
  window.observe(fix(32000), 32000);
  expect(window.summary(33000)).toMatchObject({ updates: 2, longestGapSeconds: 30, passed: false });
});

test('counts a disconnect once and includes a silent tail', () => {
  const window = trackingWindow(0);
  window.observe(fix(1000), 1000);
  window.observe({ status: 'offline' }, 2000);
  window.observe({ status: 'offline' }, 3000);
  window.observe(fix(4000), 4000);
  expect(window.summary(5000)).toMatchObject({ offline: 1, passed: false });
  expect(window.summary(41000).longestGapSeconds).toBe(37);
  expect(trackingWindow(0).summary(10000).passed).toBe(false);
});
