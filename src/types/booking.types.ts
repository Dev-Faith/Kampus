/**
 * Booking and escrow-related types
 */

export interface EscrowTransaction {
  id: string;
  bookingId: string;
  amount: number;
  status: "pending" | "held" | "released" | "refunded";
  studentId: string;
  landlordId: string;
  createdAt: string;
  releasedAt?: string;
  inspectionCode: string;
  inspectionDeadline: string;
  isInspected: boolean;
}

export interface Booking {
  id: string;
  studentId: string;
  lodgeId: string;
  lodge: {
    id: string;
    title: string;
    rent: number;
  };
  status:
    | "pending"
    | "confirmed"
    | "active"
    | "inspection_pending"
    | "completed"
    | "disputed"
    | "cancelled";
  moveInDate: string;
  specialRequests?: string;
  rent: number;
  serviceFee: number;
  totalAmount: number;
  escrow: EscrowTransaction;
  paymentReference?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingRequest {
  lodgeId: string;
  moveInDate: string;
  specialRequests?: string;
}

export interface BookingResponse {
  booking: Booking;
  escrow: EscrowTransaction;
  paymentUrl?: string; // For payment gateway
}

export interface InspectionApprovalRequest {
  escrowId: string;
  inspectionCode: string;
}

export interface DisputeEvidence {
  id: string;
  type: "image" | "video" | "document";
  url: string;
  uploadedAt: string;
}

export interface Dispute {
  id: string;
  bookingId: string;
  escrowId: string;
  studentId: string;
  landlordId: string;
  reason: string;
  evidence: DisputeEvidence[];
  status: "open" | "under_review" | "resolved" | "closed";
  resolution?: "student_refund" | "landlord_release" | "partial_split";
  createdAt: string;
  resolvedAt?: string;
}

export interface DisputeInitiationRequest {
  bookingId: string;
  reason: string;
  evidence?: DisputeEvidence[];
}

export interface BookingsState {
  items: Booking[];
  currentBooking: Booking | null;
  filters: {
    status?: "active" | "past";
  };
  isLoading: boolean;
  error: string | null;
}
