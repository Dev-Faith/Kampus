/**
 * Booking and escrow-related types
 */

export interface EscrowTransaction {
  id: string;
  bookingId: string;
  amount: number;
  status: "PENDING" | "HELD" | "DISPUTED" | "PAYOUT_PENDING" | "RELEASED" | "REFUND_PENDING" | "REFUND_FAILED" | "REFUNDED" | "pending" | "held" | "payout_pending" | "released" | "refund_pending" | "refund_failed" | "refunded" | "disputed";
  studentId: string;
  landlordId: string;
  createdAt: string;
  releasedAt?: string;
  inspectionCode: string;
  inspectionDeadline: string;
  isInspected: boolean;
  settlementConfirmed?: boolean;
  reviewRequired?: boolean;
}

export interface Booking {
  id: string;
  studentId: string;
  lodgeId: string;
  lodge: {
    id: string;
    title: string;
    rent: number;
    buildingId?: string | null;
    unitLabel?: string | null;
    building?: {
      id: string;
      name: string | null;
      address: string | null;
      campusArea: string | null;
    } | null;
  };
  status:
    | "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "REJECTED"
    | "rejected"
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
  agentFeePercent?: number;
  agentFee?: number;
  serviceFee: number;
  totalAmount: number;
  canReview?: boolean;
  landlordReview?: { id: string; rating: number; comment?: string | null; createdAt: string } | null;
  hostPayout?: {
    grossAmount: number;
    hostSuccessFee: number;
    payoutAmount: number;
    feePercent: number;
    transferFee: number | null;
    transferStatus: string | null;
    estimated: boolean;
  };
  escrow: EscrowTransaction;
  inspectionExtension?: {
    status: "PENDING" | "PAID" | "FAILED" | "REFUND_PENDING" | "REFUND_FAILED" | "REFUNDED" | null;
    amount: number | null;
    extensionNumber: number | null;
    extendedDeadline: string | null;
    paidCount: number;
    totalPaidAmount: number;
  };
  inspectionExtensionFee?: number | null;
  escrowCheckoutEnabled?: boolean;
  paymentMode?: "test" | "flutterwave" | "disabled";
  canExtendInspection?: boolean;
  canResumeInspectionExtension?: boolean;
  dispute?: {
    id: string;
    status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED" | "open" | "under_review" | "resolved" | "closed";
    reason?: string;
  } | null;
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
  bookingId: string;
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
  category?: string;
  description?: string;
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
