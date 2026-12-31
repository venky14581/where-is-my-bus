// Older imports lack lifecycle fields. Keep their recorded journeys.
export function includeJourney(status: unknown, hasRecords: boolean): boolean {
  if (status === 'scheduled') return false;
  return status === 'ended' || hasRecords;
}
