import type { Booking } from "../types/booking.types";
import type { BookingConfirmationRequest } from "../types/landlord.types";

/** The detail endpoint includes tenant contact data only for the owning landlord. */
export function landlordBookingDetail(
  response: unknown,
): BookingConfirmationRequest {
  let value = response as Record<string, unknown>;
  for (let depth = 0; depth < 4 && value && !value.id; depth++)
    value = value.data as Record<string, unknown>;
  if (!value || typeof value.id !== "string" || !value.tenant)
    throw new Error("Booking details unavailable");
  const booking = value as unknown as Booking & {
    tenant: { name: string | null; email: string | null; phone: string | null };
  };
  return {
    id: booking.id,
    lodgeId: booking.lodgeId,
    tenantId: booking.studentId,
    tenantName: booking.tenant.name,
    tenantEmail: booking.tenant.email,
    tenantPhone: booking.tenant.phone,
    moveInDate: booking.moveInDate,
    specialRequests: booking.specialRequests ?? null,
    estimatedRent: booking.rent,
    serviceFee: booking.serviceFee,
    totalPrice: booking.totalAmount,
    hostPayout: booking.hostPayout,
    status: booking.status as BookingConfirmationRequest["status"],
    createdAt: booking.createdAt,
    escrow: booking.escrow,
  };
}
