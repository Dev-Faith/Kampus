import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingStatusLabel, canAcceptBooking, unitAvailability, isActiveBooking, bookingErrorMessage } from '../src/utils/booking-state.ts';
import { normalizeBookingsResponse } from '../src/utils/booking-response.ts';

test('an unpaid reservation stays visible but cannot be accepted', () => {
  const booking = { status: 'PENDING', escrow: { status: 'PENDING' } };
  assert.equal(isActiveBooking(booking), true);
  assert.equal(bookingStatusLabel(booking), 'Awaiting payment');
  assert.equal(canAcceptBooking(booking), false);
  assert.equal(canAcceptBooking({ ...booking, escrow: { status: 'HELD' } }), true);
  assert.equal(canAcceptBooking({ ...booking, escrow: { status: 'HELD', reviewRequired: true } }), false);
});
test('terminal bookings do not contribute to active status', () => {
  for (const status of ['CANCELLED', 'rejected', 'COMPLETED']) assert.equal(isActiveBooking({ status }), false);
});
test('reserved and maintenance units never say available; an owner can open their reservation', () => {
  for (const status of ['BOOKED', 'MAINTENANCE', undefined]) {
    assert.equal(unitAvailability(status).available, false);
    assert.equal(unitAvailability(status).actionDisabled, true);
  }
  assert.equal(unitAvailability('AVAILABLE').available, true);
  for (const status of ['BOOKED', 'AVAILABLE']) {
    assert.deepEqual(unitAvailability(status, true), {
      available: false, actionDisabled: false, label: 'Reserved by you', actionLabel: 'View booking',
    });
  }
});
test('invalid serialized booking items raise a load error instead of an empty state', () => {
  assert.throws(() => normalizeBookingsResponse({ data: { items: [{}], pagination: { total: 1 } } }));
  const data = { items: [{ id: 'booking', status: 'PENDING', lodge: { id: 'unit' } }], pagination: { total: 1 } };
  for (const response of [data, { data }, { data: { data } }]) {
    assert.deepEqual(normalizeBookingsResponse(response).data, data);
  }
});
test('backend rejection reasons reach the user', () => {
  assert.equal(bookingErrorMessage({ data: { message: 'Payment must be confirmed' } }, 'Failed'), 'Payment must be confirmed');
  assert.equal(bookingErrorMessage({}, 'Try again'), 'Try again');
});
