import { collection, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useQuery } from '../data/hooks';
import { useMemo, useState } from 'react';
import { BarChart } from '../BarChart';
import { SERIES_COLOURS } from '../lib/colours';
import { byName, useBuses, useRoutes } from '../data/baseData';
import { campusToday, useReportData } from '../data/reportData';
import { csvFileName, downloadCsv, type CsvCell } from '../lib/csv';
import {
  ON_TIME_MINUTES,
  dateRange,
  guestBookings,
  punctuality,
  ridershipByDay,
  ridershipByStop,
  routeSuggestions,
  TRACKING_TARGET,
  trackingHealth,
  type ReportRoute,
} from '../lib/reports';

const TABS = [
  { id: 'tracking', label: 'Tracking' },
  { id: 'punctuality', label: 'Punctuality' },
  { id: 'ridership', label: 'Ridership' },
  { id: 'guests', label: 'Guest bookings' },
  { id: 'suggestions', label: 'Route suggestions' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const percent = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);
const minutes = (x: number | null) => (x === null ? '—' : `${x > 0 ? '+' : ''}${x} min`);
const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const share = (x: number | null) => (x === null ? null : Math.round(x * 100));
const tripName = (direction: string) => (direction === 'toCampus' ? 'morning' : 'evening');

/** Downloads a table as CSV, named after the report and the period shown. */
function CsvButton({ name, period, rows, label = 'Download CSV' }: {
  name: string;
  period: string;
  rows: () => CsvCell[][];
  label?: string;
}) {
  return (
    <button className="ghost csv-button" onClick={() => downloadCsv(csvFileName(name, period), rows())}>
      {label}
    </button>
  );
}

/** Punctuality, ridership, guest bookings and route suggestions over recent days. */
export function ReportsPage() {
  const [days, setDays] = useState(14);
  const [tab, setTab] = useState<Tab>('tracking');
  const today = campusToday();
  const { from, to } = dateRange(today, days);
  const data = useReportData(from, to);
  const routesRaw = useRoutes().data;
  const buses = useBuses().data;
  const routes: ReportRoute[] = useMemo(() => routesRaw.slice().sort(byName), [routesRaw]);
  const routeName = (id: string) => routes.find((r) => r.id === id)?.name ?? id;
  const period = `${from}-to-${to}`;

  return (
    <section className="page">
      <h2>Reports</h2>
      <div className="toolbar">
        <label className="field inline"><span>Period</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </label>
        <span className="muted">{shortDate(from)} to {shortDate(to)} · {data.trips.length} trips</span>
        <button className="ghost" onClick={data.reload} disabled={data.loading}>Refresh</button>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'guests' && <PaymentReview />}
      {data.error && <p className="alert" role="alert">{data.error}</p>}
      {data.loading ? (
        <div className="centered-small" aria-busy="true"><span className="spinner" /></div>
      ) : data.trips.length === 0 && data.bookings.length === 0 ? (
        <p className="muted">No trips recorded in this period.</p>
      ) : (
        <>
          {tab === 'tracking' && <Tracking data={data} routes={routes} routeName={routeName} period={period} busNumber={(id) => buses.find((b) => b.id === id)?.number ?? id} />}
          {tab === 'punctuality' && <Punctuality data={data} routes={routes} period={period} />}
          {tab === 'ridership' && <Ridership data={data} routes={routes} routeName={routeName} period={period} />}
          {tab === 'guests' && <Guests data={data} routes={routes} routeName={routeName} today={today} period={period} />}
          {tab === 'suggestions' && (
            <Suggestions data={data} routes={routes} routeName={routeName} capacityOf={(id) => buses.find((b) => b.id === id)?.capacity ?? 0} />
          )}
        </>
      )}
    </section>
  );
}

type Data = ReturnType<typeof useReportData>;

function Tracking({ data, routes, routeName, busNumber, period }: {
  data: Data;
  routes: ReportRoute[];
  routeName: (id: string) => string;
  busNumber: (id: string) => string;
  period: string;
}) {
  const health = useMemo(() => trackingHealth(data.trips, routes), [data.trips, routes]);
  const labels = useMemo(() => health.days.map((d) => shortDate(d.date)), [health.days]);
  const series = useMemo(() => [{
    label: 'Stops recorded (%)', values: health.days.map((d) => Math.round(d.recordedShare * 100)), colour: SERIES_COLOURS[1],
  }], [health.days]);
  const outages = health.rows.filter((r) => r.recorded === 0 && r.expected > 0);
  const incomplete = health.rows.filter((r) => r.recorded < r.expected);
  return (
    <>
      {outages.length > 0 && (
        <p role="status"><strong>No stop times on {outages.length} of {health.rows.length} trips.</strong>{' '}
          Check driver tracking for {Array.from(new Set(outages.map((r) => busNumber(r.busId)))).join(', ')}.
        </p>
      )}
      <p className="muted">
        Every stop a trip passes should get a time from the driver's phone; the target is {Math.round(TRACKING_TARGET * 100)}%.
        A stop missed on most trips is probably placed off the road; scattered gaps point at a phone that stopped sending.
      </p>
      <BarChart labels={labels} series={series} yTitle="Stops recorded (%)" label="Share of stops recorded per day" />
      <div className="csv-row">
        <CsvButton name="tracking" period={period} label="Download every trip (CSV)" rows={() => [
          ['Date', 'Bus', 'Route', 'Trip', 'Stops recorded', 'Stops expected', 'Missing stops'],
          ...health.rows.map((r) => [r.date, busNumber(r.busId), routeName(r.routeId), tripName(r.direction), r.recorded, r.expected, r.missing.join('; ')]),
        ]} />
      </div>
      <table className="table">
        <thead><tr><th>Date</th><th>Trips</th><th>Every stop recorded</th><th>Stops recorded</th></tr></thead>
        <tbody>
          {health.days.map((d) => (
            <tr key={d.date}>
              <td>{shortDate(d.date)}</td><td>{d.trips}</td><td>{d.complete}</td>
              <td className={d.recordedShare < TRACKING_TARGET ? 'below-target' : undefined}>{percent(d.recordedShare)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Stops missed most often</h3>
      {health.stops.length === 0 ? <p className="muted">None: every stop was recorded on every trip.</p> : (
        <table className="table">
          <thead><tr><th>Route</th><th>Stop</th><th>Missed</th></tr></thead>
          <tbody>
            {health.stops.map((s) => (
              <tr key={`${s.routeId}|${s.stopName}`}><td>{routeName(s.routeId)}</td><td>{s.stopName}</td><td>{s.missed} of {s.of} trips</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {incomplete.length > 0 && (
        <>
          <h3>Trips with stops missing</h3>
          <table className="table">
            <thead><tr><th>Date</th><th>Bus</th><th>Trip</th><th>Recorded</th><th>Missing</th></tr></thead>
            <tbody>
              {incomplete.map((r) => (
                <tr key={r.tripId}>
                  <td>{shortDate(r.date)}</td><td>{busNumber(r.busId)}</td>
                  <td>{routeName(r.routeId)}, {r.direction === 'toCampus' ? 'morning' : 'evening'}</td>
                  <td>{r.recorded} of {r.expected}</td><td>{r.missing.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

function Punctuality({ data, routes, period }: { data: Data; routes: ReportRoute[]; period: string }) {
  const rows = useMemo(() => punctuality(data.trips, routes), [data.trips, routes]);
  const labels = useMemo(() => rows.map((r) => r.routeName), [rows]);
  const series = useMemo(() => [{ label: 'Average minutes late', values: rows.map((r) => r.averageLateMinutes ?? 0), colour: SERIES_COLOURS[0] }], [rows]);
  return (
    <>
      <p className="muted">Morning trips: arrival at campus against the timetable. On time means no more than {ON_TIME_MINUTES} minutes late.</p>
      <BarChart labels={labels} series={series} yTitle="Minutes late at campus" label="Average minutes late at campus per route" />
      <div className="csv-row">
        <CsvButton name="punctuality" period={period} rows={() => [
          ['Route', 'Trips', 'Average minutes late', 'On time (%)', 'Worst minutes late'],
          ...rows.map((r) => [r.routeName, r.trips, r.averageLateMinutes, share(r.onTimeShare), r.worstLateMinutes]),
        ]} />
      </div>
      <table className="table">
        <thead><tr><th>Route</th><th>Trips</th><th>Average</th><th>On time</th><th>Worst</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.routeId}>
              <td>{r.routeName}</td><td>{r.trips}</td><td>{minutes(r.averageLateMinutes)}</td>
              <td>{percent(r.onTimeShare)}</td><td>{minutes(r.worstLateMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Ridership({ data, routes, routeName, period }: { data: Data; routes: ReportRoute[]; routeName: (id: string) => string; period: string }) {
  const days = useMemo(() => ridershipByDay(data.trips), [data.trips]);
  const stops = useMemo(() => ridershipByStop(data.trips, routes), [data.trips, routes]);
  const dates = useMemo(() => [...new Set(days.map((d) => d.date))].sort(), [days]);
  const labels = useMemo(() => dates.map(shortDate), [dates]);
  const series = useMemo(
    () => routes.map((r, i) => ({
      label: r.name,
      colour: SERIES_COLOURS[i % SERIES_COLOURS.length],
      values: dates.map((d) => {
        const row = days.find((x) => x.date === d && x.routeId === r.id);
        return row ? row.pass + row.alternate + row.guest : 0;
      }),
    })),
    [routes, dates, days],
  );
  return (
    <>
      <p className="muted">Riders per day, from pass scans and guest tickets, morning and evening.</p>
      <BarChart labels={labels} series={series} stacked yTitle="Riders" label="Riders per day by route" />
      <div className="csv-row">
        <CsvButton name="ridership-by-day" period={period} label="Download riders per day (CSV)" rows={() => [
          ['Date', 'Route', 'Pass', 'Other route', 'Guest', 'Total'],
          ...days.map((d) => [d.date, routeName(d.routeId), d.pass, d.alternate, d.guest, d.pass + d.alternate + d.guest]),
        ]} />
        <CsvButton name="ridership-by-stop" period={period} label="Download riders by stop (CSV)" rows={() => [
          ['Route', 'Stop', 'Riders', 'Per trip'],
          ...stops.map((s) => [routeName(s.routeId), s.stopName, s.riders, s.perTrip]),
        ]} />
      </div>
      <table className="table">
        <thead><tr><th>Date</th><th>Route</th><th>Pass</th><th>Other route</th><th>Guest</th></tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={`${d.date}|${d.routeId}`}><td>{shortDate(d.date)}</td><td>{routeName(d.routeId)}</td><td>{d.pass}</td><td>{d.alternate}</td><td>{d.guest}</td></tr>
          ))}
        </tbody>
      </table>
      <h3>Morning riders by stop</h3>
      <table className="table">
        <thead><tr><th>Route</th><th>Stop</th><th>Riders</th><th>Per trip</th></tr></thead>
        <tbody>
          {stops.map((s) => (
            <tr key={`${s.routeId}|${s.stopId}`}><td>{routeName(s.routeId)}</td><td>{s.stopName}</td><td>{s.riders}</td><td>{s.perTrip}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Guests({ data, routes, routeName, today, period }: {
  data: Data;
  routes: ReportRoute[];
  routeName: (id: string) => string;
  today: string;
  period: string;
}) {
  const rows = useMemo(() => guestBookings(data.bookings, today), [data.bookings, today]);
  const dates = useMemo(() => [...new Set(rows.map((r) => r.date))].sort(), [rows]);
  const labels = useMemo(() => dates.map(shortDate), [dates]);
  const series = useMemo(
    () => routes.map((r, i) => ({
      label: r.name,
      colour: SERIES_COLOURS[i % SERIES_COLOURS.length],
      values: dates.map((d) => rows.find((x) => x.date === d && x.routeId === r.id)?.fares ?? 0),
    })),
    [routes, dates, rows],
  );
  const total = rows.reduce((t, r) => ({ guests: t.guests + r.guests, fares: t.fares + r.fares }), { guests: 0, fares: 0 });
  if (rows.length === 0) return <p className="muted">No paid guest seats in this period.</p>;
  return (
    <>
      <p className="muted">{total.guests} guest seats, ₹{total.fares} in booked fares. Check Razorpay for net receipts after refunds.</p>
      <BarChart labels={labels} series={series} stacked yTitle="Fares (₹)" label="Booked guest fares per day by route" />
      <div className="csv-row">
        <CsvButton name="guest-bookings" period={period} rows={() => [
          ['Date', 'Route', 'Guests', 'Fares (INR)', 'No-shows'],
          ...rows.map((r) => [r.date, routeName(r.routeId), r.guests, r.fares, r.noShows]),
        ]} />
      </div>
      <table className="table">
        <thead><tr><th>Date</th><th>Route</th><th>Guests</th><th>Fares</th><th>No-shows</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.date}|${r.routeId}`}><td>{shortDate(r.date)}</td><td>{routeName(r.routeId)}</td><td>{r.guests}</td><td>₹{r.fares}</td><td>{r.noShows}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Suggestions({ data, routes, routeName, capacityOf }: {
  data: Data;
  routes: ReportRoute[];
  routeName: (id: string) => string;
  capacityOf: (busId: string) => number;
}) {
  const s = useMemo(() => routeSuggestions(data.trips, routes, capacityOf), [data.trips, routes, capacityOf]);
  return (
    <>
      <p className="muted">From morning trips, once a route has at least 5 in the period. Suggestions to look into, not decisions.</p>
      <h3>Stops with very few riders</h3>
      {s.quietStops.length === 0 ? <p className="muted">None: every stop has at least one rider per trip on average.</p> : (
        <table className="table">
          <thead><tr><th>Route</th><th>Stop</th><th>Riders per trip</th></tr></thead>
          <tbody>{s.quietStops.map((q) => <tr key={`${q.routeId}|${q.stopId}`}><td>{routeName(q.routeId)}</td><td>{q.stopName}</td><td>{q.perTrip}</td></tr>)}</tbody>
        </table>
      )}
      <h3>Routes that are regularly full</h3>
      {s.fullRoutes.length === 0 ? <p className="muted">None: no route is at 90% of its seats on half its trips.</p> : (
        <table className="table">
          <thead><tr><th>Route</th><th>Trips at 90% or more</th></tr></thead>
          <tbody>{s.fullRoutes.map((f) => <tr key={f.routeId}><td>{routeName(f.routeId)}</td><td>{percent(f.fullShare)} of {f.trips}</td></tr>)}</tbody>
        </table>
      )}
    </>
  );
}


function PaymentReview() {
  const reviews = useQuery(
    query(collection(db, 'paymentEvents'), where('state', '==', 'review')),
    (id, row) => ({ id, booking: String(row.bookingId), currency: String(row.currency),
      amount: Number(row.amount), refunded: Number(row.refunded) }),
    'payment-review',
  );
  if (reviews.error) return <p role="alert">Could not load payments requiring review.</p>;
  if (reviews.loading) return <p>Checking payments…</p>;
  if (!reviews.data.length) return null;
  return (
    <section className="alert warning">
      <strong>Payments requiring review · All dates</strong>
      <p>Check each payment in Razorpay before refunding. A processed full refund clears the entry.</p>
      <table className="table">
        <thead><tr><th>Payment</th><th>Booking</th><th>Charged</th><th>Refunded</th></tr></thead>
        <tbody>{reviews.data.map(row => (
          <tr key={row.id}>
            <td>{row.id}</td><td>{row.booking}</td>
            <td>{row.currency} {(row.amount / 100).toFixed(2)}</td>
            <td>{row.currency} {(row.refunded / 100).toFixed(2)}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}
