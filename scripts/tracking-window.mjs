// Only retain arrival times. A replayed record after reconnect is not a new fix.
export function trackingWindow(start) {
  let latest = start - 1;
  let lastArrival = start;
  let maxGap = 0;
  let updates = 0;
  let offline = 0;
  let status = 'waiting';
  return {
    observe(record, now) {
      if (!record) return;
      if (record.status === 'offline' && status !== 'offline') offline++;
      status = record.status;
      if (status !== 'running' || !Number.isSafeInteger(record.updatedAt) ||
          record.updatedAt <= latest || record.updatedAt > now) return;
      latest = record.updatedAt;
      maxGap = Math.max(maxGap, now - lastArrival);
      lastArrival = now;
      updates++;
    },
    summary(now) {
      const longest = Math.max(maxGap, now - lastArrival);
      return {
        seconds: (now - start) / 1000, updates, offline, status,
        longestGapSeconds: longest / 1000,
        passed: updates >= 2 && longest < 30000 && offline === 0 && status === 'running',
      };
    },
  };
}
