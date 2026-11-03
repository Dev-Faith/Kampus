type BookingState = {
  status?: string;
  escrow?: { status?: string; reviewRequired?: boolean } | null;
};

export const isActiveBooking = (booking: BookingState) =>
  ['PENDING', 'CONFIRMED', 'ACTIVE'].includes(String(booking.status).toUpperCase());

export const canAcceptBooking = (booking: BookingState) =>
  String(booking.status).toUpperCase() === 'PENDING'
  && String(booking.escrow?.status).toUpperCase() === 'HELD'
  && !booking.escrow?.reviewRequired;

export function bookingStatusLabel(booking: BookingState): string {
  const status = String(booking.status ?? '').toUpperCase();
  const paymentStatus = String(booking.escrow?.status ?? '').toUpperCase();
  if (booking.escrow?.reviewRequired || paymentStatus === 'DISPUTED') return 'Under review';
  if (status === 'PENDING') {
    if (paymentStatus === 'HELD') return 'Awaiting landlord';
    if (!paymentStatus || paymentStatus === 'PENDING') return 'Awaiting payment';
    return 'Payment needs review';
  }
  return ({ CONFIRMED: 'Inspection pending', ACTIVE: 'Active', COMPLETED: 'Move-in verified',
    CANCELLED: 'Cancelled', REJECTED: 'Declined' } as Record<string, string>)[status] ?? 'Status unavailable';
}

export function unitAvailability(status?: string, hasOwnReservation = false) {
  const normalized = String(status ?? '').toUpperCase();
  const available = normalized === 'AVAILABLE' && !hasOwnReservation;
  return {
    available,
    actionDisabled: !hasOwnReservation && !available,
    label: hasOwnReservation ? 'Reserved by you'
      : available ? 'Available now'
      : normalized === 'BOOKED' ? 'Reserved / unavailable'
      : normalized === 'MAINTENANCE' ? 'Under maintenance' : 'Unavailable',
    actionLabel: hasOwnReservation ? 'View booking' : available ? 'Reserve unit' : 'Unavailable',
  };
}

export function bookingErrorMessage(error: unknown, fallback: string): string {
  const value = error as { data?: { message?: unknown; data?: { message?: unknown } }; message?: unknown };
  const message = value?.data?.message ?? value?.data?.data?.message ?? value?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}
