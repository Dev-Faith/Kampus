import type { Booking } from '../types/booking.types';

export function normalizeBookingsResponse(response: any) {
  const payload = response?.data?.data ?? response?.data ?? response;
  if (!Array.isArray(payload?.items) || payload.items.some((item: any) =>
    !item?.id || !item?.status || !item?.lodge?.id,
  )) {
    throw new Error('Booking details could not be loaded. Please refresh or contact Kampus support.');
  }
  return {
    ...response,
    data: { ...payload, items: payload.items as Booking[] },
  };
}
