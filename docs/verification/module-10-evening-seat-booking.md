# 10 · Evening seat booking

[Verification summary](README.md) · [Module specification](../modules/module-10-evening-seat-booking.md)

## Payment recovery

Ran booking, payment and mocked webhook tests. Replayed a capture and full refund. Repeated order lookups for an active reservation, an expired booking and a replacement order. Verified one ticket and one release in the replay test.

## Firebase checks passed

Two riders competed for the last seat and only one obtained it. The emulator also exercised booking expiry, cancellation, ticket reuse and payment-review access rules. Gateway calls were simulated.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Seat availability, simulated checkout, returning an unpaid seat and displaying a ticket.

[booking](../../app/test/booking_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

A dropped checkout callback and missing webhook could hide a payment. Added signed webhook handling and a scheduled lookup for new orders. Late or mismatched captures go to office review. Full refunds release matching unused seats. An old order cannot claim a replacement seat.

## Additional failure checks

Simulated a provider HTTP 503 response and then a successful retry with no captured payments. Neither attempt issued a ticket or updated a booking. A webhook with an invalid signature returned HTTP 401 without calling the provider or writing data. No Razorpay account was contacted.

## Field verification

Run the test-mode drill in the pilot plan. Check scheduler throughput and provider limits. The job checks up to 50 due orders per five-minute run. Earlier unmapped orders need manual review. The office initiates transfers in Razorpay.

## Evidence

- [functions/src/payments.test.ts](../../functions/src/payments.test.ts)
- [functions/src/webhook.test.ts](../../functions/src/webhook.test.ts)
- [functions/src/booking.test.ts](../../functions/src/booking.test.ts)
- [tests/e2e/m10-booking.test.js](../../tests/e2e/m10-booking.test.js)
