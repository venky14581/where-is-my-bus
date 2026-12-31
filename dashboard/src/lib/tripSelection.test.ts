import { expect, test } from 'vitest';
import { includeJourney } from './tripSelection';

test('complete tracking outages count, unused reservations do not', () => {
  expect(includeJourney('ended', false)).toBe(true);
  expect(includeJourney('scheduled', false)).toBe(false);
  expect(includeJourney('scheduled', true)).toBe(false);
  expect(includeJourney(undefined, true)).toBe(true);
});
