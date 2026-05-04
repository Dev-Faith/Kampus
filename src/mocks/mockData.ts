/**
 * Mock data for sandbox testing (frontend development)
 * Matches all API response types defined in src/types
 */

import type {
  Booking,
  Lodge,
  LoginResponse,
  OTPResponse,
  PaginatedResponse,
  Student,
} from "@/types";

// ==================== AUTH MOCKS ====================

export const MOCK_STUDENT: Student = {
  id: "student_123",
  phone: "+2348123456789",
  email: "student@university.edu.ng",
  fullName: "Adebayo Okafor",
  matricNumber: "21/0001",
  department: "Computer Science",
  profilePicture: "",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const MOCK_LOGIN_RESPONSE: LoginResponse = {
  accessToken: "mock_access_token_" + Date.now(),
  refreshToken: "mock_refresh_token_" + Date.now(),
  user: MOCK_STUDENT,
};

export const MOCK_OTP_RESPONSE: OTPResponse = {
  accessToken: "mock_access_token_verified_" + Date.now(),
  refreshToken: "mock_refresh_token_verified_" + Date.now(),
  user: {
    id: "user_temp_" + Date.now(),
    phone: "+2348123456789",
    email: "user@university.edu.ng",
    fullName: "", // Empty - profile setup will fill this
    profilePicture: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    // Intentionally excluding matricNumber and department (student-specific)
    // so that profile setup screens are shown
  },
};

// ==================== LANDLORD MOCKS ====================

export const MOCK_LANDLORD = {
  id: "landlord_001",
  fullName: "Adeyemi Properties",
  email: "adeyemi@properties.ng",
  phone: "+2349012345678",
  profilePicture: "",
  isVerified: true,
  kycStatus: "approved" as const,
  rating: 4.8,
  reviewCount: 24,
  bankName: "Zenith Bank",
  bankAccountNumber: "1234567890",
  bankAccountName: "Adeyemi Properties",
  bvn: "12345678901",
  businessName: "Adeyemi Properties Limited",
  businessRegistration: "RC-1234567",
  createdAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(),
  updatedAt: new Date().toISOString(),
};

// ==================== LODGE MOCKS ====================

export const MOCK_LODGES: Lodge[] = [
  {
    id: "lodge_001",
    landlordId: "landlord_001",
    title: "A-Z Lodge",
    description: "Modern 2-bedroom apartment in the heart of Lekki",
    address: "Opposite DLCF",
    city: "Gidankwano",
    state: "Minna",
    latitude: 6.426521,
    longitude: 3.581184,
    rent: 250000,
    numberOfRooms: 2,
    capacity: 4,
    distanceToCampus: 5.2,
    category: "apartment",
    status: "available",
    images: [
      {
        id: "img_001",
        url: require("../../assets/img/az.jpg"),
        isPrimary: true,
        uploadedAt: new Date().toISOString(),
      },
      {
        id: "img_002",
        url: "https://via.placeholder.com/400x300?text=Lekki+Apt+2",
        isPrimary: false,
        uploadedAt: new Date().toISOString(),
      },
    ],
    amenities: [
      { id: "a1", name: "AC" },
      { id: "a2", name: "Kitchen" },
      { id: "a3", name: "Parking" },
      { id: "a4", name: "WiFi" },
    ],
    landlord: {
      id: "landlord_001",
      fullName: "Mr. Adeyemi",
      email: "adeyemi@properties.ng",
      phone: "+2349012345678",
      isVerified: true,
      kycStatus: "approved",
      rating: 4.8,
      reviewCount: 24,
    },
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "lodge_002",
    landlordId: "landlord_002",
    title: "Dee's Lodge",
    description: "Self-contained room with private bathroom and kitchen",
    address: "Adjacent Living Faith Church",
    city: "Gidankwano",
    state: "Minna",
    latitude: 6.529953,
    longitude: 3.391519,
    rent: 120000,
    numberOfRooms: 1,
    capacity: 2,
    distanceToCampus: 3.1,
    category: "room",
    status: "available",
    images: [
      {
        id: "img_003",
        url: require("../../assets/img/Dee.jpg"),
        isPrimary: true,
        uploadedAt: new Date().toISOString(),
      },
      {
        id: "img_004",
        url: "https://via.placeholder.com/400x300?text=Yaba+Room+2",
        isPrimary: false,
        uploadedAt: new Date().toISOString(),
      },
    ],
    amenities: [
      { id: "a5", name: "Kitchen" },
      { id: "a6", name: "WiFi" },
      { id: "a7", name: "Security" },
    ],
    landlord: {
      id: "landlord_002",
      fullName: "Mrs. Chioma",
      email: "chioma@properties.ng",
      phone: "+2349087654321",
      isVerified: true,
      kycStatus: "approved",
      rating: 4.6,
      reviewCount: 18,
    },
    createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "lodge_003",
    landlordId: "landlord_003",
    title: "Mozart Lodge",
    description: "Premium penthouse with panoramic city views",
    address: "Adjacent DLCF",
    city: "Gidankwano",
    state: "Minna",
    latitude: 6.432897,
    longitude: 3.629485,
    rent: 850000,
    numberOfRooms: 4,
    capacity: 8,
    distanceToCampus: 8.5,
    category: "premium",
    status: "available",
    images: [
      {
        id: "img_005",
        url: require("../../assets/img/mozart.jpg"),
        isPrimary: true,
        uploadedAt: new Date().toISOString(),
      },
      {
        id: "img_006",
        url: "https://via.placeholder.com/400x300?text=Ikoyi+Pent+2",
        isPrimary: false,
        uploadedAt: new Date().toISOString(),
      },
    ],
    amenities: [
      { id: "a8", name: "AC" },
      { id: "a9", name: "Pool" },
      { id: "a10", name: "Gym" },
      { id: "a11", name: "Parking" },
      { id: "a12", name: "WiFi" },
      { id: "a13", name: "Security" },
    ],
    landlord: {
      id: "landlord_003",
      fullName: "Dr. Oluwaseun",
      email: "oluwaseun@luxeprops.ng",
      phone: "+2349098765432",
      isVerified: true,
      kycStatus: "approved",
      rating: 4.9,
      reviewCount: 42,
    },
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "lodge_004",
    landlordId: "landlord_004",
    title: "Nulge Lodge",
    description: "Budget-friendly hostel with shared facilities",
    address: "Behind Mozart Lodge",
    city: "Gidankwano",
    state: "Minna",
    latitude: 6.506948,
    longitude: 3.367216,
    rent: 50000,
    numberOfRooms: 1,
    capacity: 2,
    distanceToCampus: 6.0,
    category: "hostel",
    status: "available",
    images: [
      {
        id: "img_007",
        url: require("../../assets/img/nulge.jpg"),
        isPrimary: true,
        uploadedAt: new Date().toISOString(),
      },
      {
        id: "img_008",
        url: "https://via.placeholder.com/400x300?text=Surulere+Host+2",
        isPrimary: false,
        uploadedAt: new Date().toISOString(),
      },
    ],
    amenities: [
      { id: "a14", name: "WiFi" },
      { id: "a15", name: "Security" },
      { id: "a16", name: "Kitchen" },
    ],
    landlord: {
      id: "landlord_004",
      fullName: "Mr. Tunde",
      email: "tunde@hostels.ng",
      phone: "+2349012388765",
      isVerified: true,
      kycStatus: "approved",
      rating: 4.3,
      reviewCount: 67,
    },
    createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "lodge_005",
    landlordId: "landlord_005",
    title: "Alpha - Omega Lodge",
    description: "Studio apartments perfect for professionals",
    address: "Beside A-Z Lodge",
    city: "Gidankwano",
    state: "Minna",
    latitude: 9.084158,
    longitude: 7.494107,
    rent: 300000,
    numberOfRooms: 1,
    capacity: 2,
    distanceToCampus: 4.2,
    category: "apartment",
    status: "available",
    images: [
      {
        id: "img_009",
        url: require("../../assets/img/alphaomega.jpg"),
        isPrimary: true,
        uploadedAt: new Date().toISOString(),
      },
      {
        id: "img_010",
        url: "https://via.placeholder.com/400x300?text=Maitama+Studio+2",
        isPrimary: false,
        uploadedAt: new Date().toISOString(),
      },
    ],
    amenities: [
      { id: "a17", name: "AC" },
      { id: "a18", name: "WiFi" },
      { id: "a19", name: "Parking" },
      { id: "a20", name: "Security" },
    ],
    landlord: {
      id: "landlord_005",
      fullName: "Ms. Zainab",
      email: "zainab@abuja-props.ng",
      phone: "+2349045123456",
      isVerified: true,
      kycStatus: "approved",
      rating: 4.7,
      reviewCount: 31,
    },
    createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const MOCK_LODGES_PAGINATED: PaginatedResponse<Lodge> = {
  items: MOCK_LODGES,
  total: MOCK_LODGES.length,
  page: 1,
  pageSize: 20,
  hasMore: false,
};

// ==================== BOOKING MOCKS ====================

export const MOCK_BOOKINGS: Booking[] = [
  {
    id: "booking_001",
    studentId: MOCK_STUDENT.id,
    lodgeId: MOCK_LODGES[0].id,
    lodge: {
      id: MOCK_LODGES[0].id,
      title: MOCK_LODGES[0].title,
      rent: MOCK_LODGES[0].rent,
    },
    status: "active",
    moveInDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    specialRequests: "Please provide extra bedding",
    rent: MOCK_LODGES[0].rent,
    serviceFee: 25000,
    totalAmount: MOCK_LODGES[0].rent + 25000,
    escrow: {
      id: "escrow_001",
      bookingId: "booking_001",
      amount: MOCK_LODGES[0].rent + 25000,
      status: "held",
      studentId: MOCK_STUDENT.id,
      landlordId: MOCK_LODGES[0].landlordId,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      inspectionCode: "INSP-001-ABC",
      inspectionDeadline: new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      isInspected: false,
    },
    paymentReference: "PAY-001-XYZ",
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "booking_002",
    studentId: MOCK_STUDENT.id,
    lodgeId: MOCK_LODGES[1].id,
    lodge: {
      id: MOCK_LODGES[1].id,
      title: MOCK_LODGES[1].title,
      rent: MOCK_LODGES[1].rent,
    },
    status: "pending",
    moveInDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    specialRequests: undefined,
    rent: MOCK_LODGES[1].rent,
    serviceFee: 15000,
    totalAmount: MOCK_LODGES[1].rent + 15000,
    escrow: {
      id: "escrow_002",
      bookingId: "booking_002",
      amount: MOCK_LODGES[1].rent + 15000,
      status: "held",
      studentId: MOCK_STUDENT.id,
      landlordId: MOCK_LODGES[1].landlordId,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      inspectionCode: "INSP-002-DEF",
      inspectionDeadline: new Date(
        Date.now() + 45 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      isInspected: false,
    },
    paymentReference: undefined,
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const MOCK_BOOKINGS_PAGINATED: PaginatedResponse<Booking> = {
  items: MOCK_BOOKINGS,
  total: MOCK_BOOKINGS.length,
  page: 1,
  pageSize: 20,
  hasMore: false,
};
