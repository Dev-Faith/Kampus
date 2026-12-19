/**
 * Lodge and property-related types
 */

export interface Amenity {
  id: string;
  name: string;
  icon?: string;
  category?: string;
  description?: string;
  createdAt?: string;
}

export interface LodgeImage {
  id: string;
  url: string;
  isPrimary: boolean;
  uploadedAt: string;
}

export interface LodgeBuildingSummary {
  id: string;
  landlordId?: string;
  name: string | null;
  city: string;
  state: string | null;
  university: string | null;
  campusArea: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  unitCount?: number;
}

export interface Landlord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  profilePicture?: string;
  isVerified: boolean;
  kycStatus: "pending" | "approved" | "rejected";
  rating?: number;
  reviewCount?: number;
}

export interface Lodge {
  id: string;
  buildingId?: string | null;
  building?: LodgeBuildingSummary | null;
  landlordId: string;
  landlord: Landlord;
  title: string;
  unitLabel?: string | null;
  description: string;
  address: string;
  city: string;
  state: string;
  university?: string | null;
  campusArea?: string | null;
  latitude: number | null;
  longitude: number | null;
  rent: number;
  agentFeePercent?: number;
  serviceFee?: number;
  numberOfRooms: number | null;
  capacity: number;
  amenities: Amenity[];
  images: LodgeImage[];
  distanceToCampus?: number; // in kilometers
  category: string | null;
  status?:
    | "available"
    | "occupied"
    | "under_dispute"
    | "unavailable"
    | "booked"
    | "maintenance";
  occupancyStatus?:
    | "available"
    | "booked"
    | "maintenance"
    | "AVAILABLE"
    | "BOOKED"
    | "MAINTENANCE";
  primaryImage?: LodgeImage;
  rules?: string[];
  availableFrom?: string;
  reviews?: unknown[];
  saved?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LodgeFilter {
  priceMin?: number;
  priceMax?: number;
  category?: string;
  amenityIds?: string[];
  searchQuery?: string;
  university?: string;
  campusArea?: string;
}

export interface LodgesResponse {
  items: Lodge[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
