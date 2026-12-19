import { EscrowTransaction } from "./booking.types";
import { Lodge } from "./lodge.types";

/**
 * Extended Landlord User Type
 * Includes financial and KYC information
 */
export interface LandlordUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  profileStatus?: "uncompleted" | "completed";
  profilePicture?: string;
  isVerified: boolean;
  kycStatus: "pending" | "approved" | "rejected";
  rating: number;
  reviewCount: number;
  // Financial info
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  bvn?: string; // Bank Verification Number
  // Business info
  businessName?: string;
  businessRegistration?: string;
  // Metadata
  createdAt: string;
  updatedAt: string;
}

/**
 * Landlord Property Creation Request
 */
export interface CreatePropertyRequest {
  buildingId?: string;
  buildingName?: string;
  title: string;
  unitLabel?: string;
  description: string;
  category: string;
  university: string;
  area: string;
  city: string;
  state: string;
  address: string;
  latitude?: number;
  longitude?: number;
  distanceToCampus?: number;
  numberOfRooms: number;
  capacity: number;
  rent: number;
  agentFeePercent?: number;
  serviceFee?: number;
  amenities?: string[]; // Array of amenity IDs; optional when none apply
  images: {
    url: string;
    isPrimary: boolean;
  }[];
}

/**
 * Landlord Property Update Request
 */
export interface UpdatePropertyRequest {
  id: string;
  buildingId?: string;
  buildingName?: string;
  createBuilding?: boolean;
  title?: string;
  unitLabel?: string;
  description?: string;
  category?: string;
  university?: string;
  area?: string;
  city?: string;
  state?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  distanceToCampus?: number;
  numberOfRooms?: number;
  capacity?: number;
  rent?: number;
  agentFeePercent?: number;
  serviceFee?: number;
  amenities?: string[];
  images?: {
    url: string;
    isPrimary: boolean;
  }[];
  status?: "available" | "booked" | "maintenance";
}

/**
 * Landlord Dashboard Statistics
 */
export interface LandlordStats {
  totalProperties: number;
  availableProperties: number;
  bookedProperties: number;
  occupiedProperties?: number;
  reservedProperties?: number;
  unavailableProperties?: number;
  awaitingPaymentBookings?: number;
  readyForConfirmation?: number;
  maintenanceProperties: number;
  totalBookings: number;
  pendingConfirmations: number;
  confirmedBookings: number;
  revenue: number;
  heldEarnings?: number;
  readyToWithdraw?: number;
  paidOut?: number;
  averageRating: number;
  reviewCount: number;
}

export type LandlordBookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled"
  | "rejected";

export interface LandlordBookingsPagination {
  page: number;
  pageSize: number;
  total: number;
  pendingCount: number;
}

export interface LandlordBookingsResponse {
  items: BookingConfirmationRequest[];
  pagination: LandlordBookingsPagination;
}

export interface LandlordBookingSummaryResponse {
  pending: number;
  confirmed: number;
  rejected: number;
}

/**
 * Booking Confirmation Request (from tenant)
 */
export interface BookingConfirmationRequest {
  id: string;
  lodgeId: string;
  tenantId: string;
  tenantName: string | null;
  tenantEmail: string | null;
  tenantPhone: string | null;
  moveInDate: string;
  specialRequests: string | null;
  estimatedRent: number | null;
  serviceFee: number | null;
  agentFeePercent?: number;
  agentFee?: number;
  totalPrice: number | null;
  hostPayout?: {
    grossAmount: number;
    hostSuccessFee: number;
    payoutAmount: number;
    feePercent: number;
    transferFee: number | null;
    transferStatus: string | null;
    estimated: boolean;
  };
  status: LandlordBookingStatus;
  createdAt: string;
  escrow?: EscrowTransaction | null;
  inspectionCode?: string | null;
  inspectionDeadline?: string | null;
}

/**
 * Booking Confirmation Response (landlord action)
 */
export interface ConfirmBookingRequest {
  bookingId: string;
  action: "confirm" | "reject";
  message?: string;
}

/**
 * Landlord Property with Extended Info
 */
export interface LandlordProperty extends Lodge {
  landlordId: string;
  status: "available" | "booked" | "maintenance";
  pendingBookings: number;
  confirmedBookings: number;
  occupancyRate: number;
  monthlyRevenue: number;
}
