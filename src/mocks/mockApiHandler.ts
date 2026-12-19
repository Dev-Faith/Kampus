/**
 * Mock API Interceptor
 * Intercepts RTK Query requests and returns mock data
 * Toggle ENABLE_MOCK_API to switch between mock and real API
 *
 * BOOKING STATE MACHINE:
 * ┌─────────────┐
 * │   PENDING   │  ← Created, awaiting payment
 * └──────┬──────┘
 *        │ Payment verified
 * ┌──────▼──────┐
 * │   ACTIVE    │  ← Payment confirmed, occupying property
 * └──────┬──────┘
 *        │ Inspection submitted
 * ┌──────▼──────┐
 * │  COMPLETED  │  ← Inspection done, property handed over
 * └─────────────┘
 *
 * CANCELLED: Can happen from PENDING or ACTIVE state
 *
 * TAB FILTERING:
 * - Active Tab: "pending" OR "active" (ongoing bookings)
 * - Past Tab: "completed" OR "cancelled" (historical)
 */

import {
  MOCK_BOOKINGS_PAGINATED,
  MOCK_LANDLORD,
  MOCK_LODGES_PAGINATED,
  MOCK_OTP_RESPONSE,
  MOCK_STUDENT,
} from "./mockData";

const lodgesSeed = ((MOCK_LODGES_PAGINATED as any).data ??
  (MOCK_LODGES_PAGINATED as any).items ??
  []) as any[];
const bookingsSeed = ((MOCK_BOOKINGS_PAGINATED as any).data ??
  (MOCK_BOOKINGS_PAGINATED as any).items ??
  []) as any[];

const mockBookings = [...bookingsSeed];
const mockSavedLodgeIds = new Set<string>();

const mockLandlordBookings: any[] = [
  {
    id: "booking_L001",
    lodgeId: "lodge_001",
    tenantId: "student_001",
    tenantName: "Ahmed Hassan",
    tenantEmail: "ahmed@university.edu.ng",
    tenantPhone: "+2348012345678",
    moveInDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    specialRequests: "Please provide extra bedding",
    estimatedRent: 150000,
    serviceFee: 25000,
    totalPrice: 175000,
    status: "pending",
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    escrow: {
      id: "escrow_L001",
      bookingId: "booking_L001",
      amount: 175000,
      status: "pending",
      inspectionCode: "INSP-782194",
      inspectionDeadline: new Date(
        Date.now() + 21 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      isInspected: false,
    },
  },
  {
    id: "booking_L002",
    lodgeId: "lodge_002",
    tenantId: "student_002",
    tenantName: "Chioma Okafor",
    tenantEmail: "chioma@university.edu.ng",
    tenantPhone: "+2348123456789",
    moveInDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    specialRequests: undefined,
    estimatedRent: 120000,
    serviceFee: 20000,
    totalPrice: 140000,
    status: "confirmed",
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    escrow: {
      id: "escrow_L002",
      bookingId: "booking_L002",
      amount: 140000,
      status: "held",
      inspectionCode: "INSP-482910",
      inspectionDeadline: new Date(
        Date.now() + 10 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      isInspected: false,
    },
  },
  {
    id: "booking_L003",
    lodgeId: "lodge_003",
    tenantId: "student_003",
    tenantName: "Oluwaseun Adebayo",
    tenantEmail: "oluwaseun@university.edu.ng",
    tenantPhone: "+2349087654321",
    moveInDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    specialRequests: "Needs parking space",
    estimatedRent: 180000,
    serviceFee: 30000,
    totalPrice: 210000,
    status: "rejected",
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    escrow: {
      id: "escrow_L003",
      bookingId: "booking_L003",
      amount: 210000,
      status: "refunded",
      inspectionCode: "INSP-192837",
      inspectionDeadline: new Date(
        Date.now() - 16 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      isInspected: false,
    },
  },
];

// Mock notifications data
const mockNotifications = [
  {
    id: "n_001",
    title: "Booking Confirmed",
    message: "Your booking for A-Z Lodge has been confirmed.",
    type: "booking" as const,
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    isRead: false,
  },
  {
    id: "n_002",
    title: "Inspection Reminder",
    message: "Inspection deadline is in 3 days.",
    type: "inspection" as const,
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    isRead: false,
  },
  {
    id: "n_003",
    title: "Payment Received",
    message: "Your escrow payment was received successfully.",
    type: "payment" as const,
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    isRead: true,
  },
];

/**
 * Toggle this to enable/disable mock API
 * Set to true for frontend development without backend
 * Set to false when backend is ready
 */
export const ENABLE_MOCK_API = false;

interface MockRequest {
  url: string;
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  body?: any;
}

interface MockResponse {
  status: number;
  body: any;
  ok: boolean;
}

/**
 * Mock API handler - returns mock data based on endpoint
 */
export const mockApiHandler = (request: MockRequest): MockResponse | null => {
  if (!ENABLE_MOCK_API) {
    return null; // Let real API handle it
  }

  const { url, method, body } = request;

  const getLodgeIdFromUrl = () => {
    const match = url.match(/\/lodges\/([^/?]+)/);
    return match?.[1];
  };

  // ==================== AUTH ENDPOINTS ====================
  if (url.includes("/auth/send-otp") && method === "POST") {
    return {
      status: 200,
      ok: true,
      body: {
        requestId: "request_" + Date.now(),
        expiresIn: 300,
      },
    };
  }

  if (url.includes("/auth/login") && method === "POST") {
    // Password-based login
    // Mock: accept any email/phone with non-empty password
    const { emailOrPhone, password } = body;
    if (!emailOrPhone || !password) {
      return {
        status: 400,
        ok: false,
        body: { error: "Email/phone and password are required" },
      };
    }

    // Return a student with fullName empty to trigger profile setup
    return {
      status: 200,
      ok: true,
      body: {
        accessToken: "mock_access_token_pwd_" + Date.now(),
        refreshToken: "mock_refresh_token_pwd_" + Date.now(),
        user: {
          id: "user_pwd_" + Date.now(),
          phone: emailOrPhone.includes("@") ? "+2348123456789" : emailOrPhone,
          email: emailOrPhone.includes("@")
            ? emailOrPhone
            : "user@university.edu.ng",
          fullName: "", // Empty - profile setup will fill this
          profilePicture: "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          // Intentionally not including student-specific fields
        },
      },
    };
  }

  if (url.includes("/auth/verify-otp") && method === "POST") {
    return {
      status: 200,
      ok: true,
      body: MOCK_OTP_RESPONSE,
    };
  }

  if (url.includes("/auth/complete-profile") && method === "POST") {
    const updatedStudent = { ...MOCK_STUDENT, ...body };
    return {
      status: 200,
      ok: true,
      body: updatedStudent,
    };
  }

  if (url.includes("/auth/me") && method === "GET") {
    return {
      status: 200,
      ok: true,
      body: MOCK_STUDENT,
    };
  }

  if (url.includes("/auth/logout") && method === "POST") {
    return {
      status: 200,
      ok: true,
      body: {},
    };
  }

  // ==================== LANDLORD ENDPOINTS ====================
  if (url.includes("/landlords/profile") && method === "POST") {
    // Mock landlord profile completion
    const updatedLandlord = {
      id: "landlord_" + Date.now(),
      phone: "+2348123456789",
      email: "landlord@example.com",
      fullName: body?.fullName || "John Doe",
      businessName: body?.businessName || "",
      businessRegistration: body?.businessRegistration || "",
      bankName: body?.bankName || "Zenith Bank",
      bankAccountName: body?.bankAccountName || "John Doe",
      bankAccountNumber: body?.bankAccountNumber || "1234567890",
      bvn: body?.bvn || "12345678901",
      profilePicture: body?.profilePicture || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return {
      status: 200,
      ok: true,
      body: updatedLandlord,
    };
  }

  if (url.includes("/landlords/profile") && method === "GET") {
    // Mock get landlord profile
    return {
      status: 200,
      ok: true,
      body: MOCK_LANDLORD,
    };
  }

  // ==================== LANDLORD BOOKINGS ENDPOINTS ====================
  if (
    url.includes("/landlords/bookings") &&
    !url.includes("/confirm") &&
    !url.includes("/reject") &&
    !url.includes("/verify-inspection") &&
    method === "GET"
  ) {
    const statusMatch = url.match(/[?&]status=([^&]+)/);
    const rawStatus = statusMatch ? statusMatch[1] : "pending";
    const status = rawStatus.toLowerCase();

    const filteredBookings = mockLandlordBookings.filter(
      (booking) => String(booking.status).toLowerCase() === status,
    );

    return {
      status: 200,
      ok: true,
      body: {
        items: filteredBookings,
        total: filteredBookings.length,
        pendingCount: mockLandlordBookings.filter(
          (b) => String(b.status).toLowerCase() === "pending",
        ).length,
      },
    };
  }

  if (
    url.includes("/landlords/bookings") &&
    url.includes("/confirm") &&
    method === "POST"
  ) {
    const parts = url.split("?")[0].split("/");
    const bookingId = parts[parts.length - 2];
    const target = mockLandlordBookings.find((b) => b.id === bookingId);
    if (target) {
      target.status = "confirmed";
      if (target.escrow) {
        target.escrow.status = "held";
      }
    }

    return {
      status: 200,
      ok: true,
      body: {
        id: bookingId || "booking_L001",
        status: "confirmed",
        message: "Booking confirmed successfully. Escrow funds secured.",
      },
    };
  }

  if (
    url.includes("/landlords/bookings") &&
    url.includes("/reject") &&
    method === "POST"
  ) {
    const parts = url.split("?")[0].split("/");
    const bookingId = parts[parts.length - 2];
    const target = mockLandlordBookings.find((b) => b.id === bookingId);
    if (target) {
      target.status = "rejected";
      if (target.escrow) {
        target.escrow.status = "refunded";
      }
    }

    return {
      status: 200,
      ok: true,
      body: {
        id: bookingId || "booking_L001",
        status: "rejected",
        message: "Booking rejected. Escrow deposit refunded to student.",
      },
    };
  }

  if (
    url.includes("/landlords/bookings") &&
    url.includes("/verify-inspection") &&
    method === "POST"
  ) {
    const parts = url.split("?")[0].split("/");
    const bookingId = parts[parts.length - 2];
    const target = mockLandlordBookings.find((b) => b.id === bookingId);
    const inspectionCode = body?.inspectionCode?.trim()?.toUpperCase();

    if (target && target.escrow) {
      target.escrow.isInspected = true;
      target.escrow.status = "released";
      target.status = "confirmed";
      target.isInspected = true;
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message:
          "Inspection code verified successfully! Rent funds released to your bank account.",
        data: {
          id: bookingId,
          isInspected: true,
          status: "released",
          payoutAmount: target?.totalPrice ?? 140000,
        },
      },
    };
  }

  // ==================== LODGE ENDPOINTS ====================
  // Check single lodge first (more specific pattern)
  if (url.includes("/lodges/") && !url.includes("/save") && method === "GET") {
    // Get single lodge
    const lodgeId = url.split("/").pop()?.split("?")[0]; // Remove query params
    const lodge = lodgesSeed.find((l) => l.id === lodgeId);
    if (!lodge) {
      return {
        status: 404,
        ok: false,
        body: { error: "Lodge not found" },
      };
    }
    return {
      status: 200,
      ok: true,
      body: {
        ...lodge,
        saved: mockSavedLodgeIds.has(lodge.id),
      },
    };
  }

  // Get saved lodges
  if (url.includes("/lodges/saved") && method === "GET") {
    const savedLodges = lodgesSeed
      .filter((lodge) => mockSavedLodgeIds.has(lodge.id))
      .map((lodge) => ({ ...lodge, saved: true }));

    return {
      status: 200,
      ok: true,
      body: {
        items: savedLodges,
        total: savedLodges.length,
        page: 1,
        pageSize: 20,
        hasMore: false,
      },
    };
  }

  // Then check list of lodges (less specific pattern)
  if (url.includes("/lodges") && !url.includes("/save") && method === "GET") {
    // Handle search, filter, pagination query params
    const lodgesWithSavedState = lodgesSeed.map((lodge) => ({
      ...lodge,
      saved: mockSavedLodgeIds.has(lodge.id),
    }));

    return {
      status: 200,
      ok: true,
      body: {
        items: lodgesWithSavedState,
        total: lodgesWithSavedState.length,
        page: 1,
        pageSize: 20,
        hasMore: false,
      },
    };
  }

  if (url.includes("/amenities") && method === "GET") {
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Amenities fetched successfully",
        data: [
          { id: "prepaid_meter", name: "Prepaid Meter" },
          { id: "borehole", name: "Borehole" },
          { id: "starlink", name: "Starlink Internet" },
          { id: "ac", name: "Air Conditioning" },
          { id: "fan", name: "Fan", icon: "air", category: "comfort" },
          { id: "kitchen", name: "Kitchen" },
          { id: "toilet", name: "Toilet", icon: "wc", category: "facilities" },
          { id: "cabinet", name: "Cabinet", icon: "storage", category: "furnishings" },
          { id: "wardrobe", name: "Wardrobe", icon: "checkroom", category: "furnishings" },
          { id: "parking", name: "Parking Space" },
          { id: "security", name: "24/7 Security" },
          { id: "fenced_compound", name: "Fenced Compound", icon: "fence", category: "security" },
          { id: "barbed_wire_fence", name: "Barbed-Wire Fence", icon: "fence", category: "security" },
          { id: "security_guard_gateman", name: "Security Guard / Gateman", icon: "security", category: "security" },
          { id: "generator", name: "Generator" },
          { id: "electricity", name: "Electricity", icon: "bolt", category: "utilities" },
          { id: "pool", name: "Swimming Pool" },
          { id: "gym", name: "Gym" },
        ],
      },
    };
  }

  if (url.includes("/save") && method === "POST") {
    const lodgeId = getLodgeIdFromUrl();
    if (lodgeId) {
      mockSavedLodgeIds.add(lodgeId);
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Lodge saved successfully",
        data: { saved: true, savedCount: mockSavedLodgeIds.size },
      },
    };
  }

  if (url.includes("/unsave") && method === "POST") {
    const lodgeId = getLodgeIdFromUrl();
    if (lodgeId) {
      mockSavedLodgeIds.delete(lodgeId);
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Lodge removed from saved",
        data: { saved: false, savedCount: mockSavedLodgeIds.size },
      },
    };
  }

  if (url.includes("/rate") && method === "POST") {
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Rating submitted successfully",
        data: { rating: body.rating },
      },
    };
  }

  // ==================== BOOKING ENDPOINTS ====================
  if (
    url.includes("/bookings") &&
    !url.includes("/bookings/") &&
    method === "GET"
  ) {
    // Get bookings with optional status filter
    let bookings = mockBookings;

    // Filter by status if provided in query params
    const statusMatch = url.match(/[?&]status=([^&]+)/);
    const statusParam = statusMatch ? decodeURIComponent(statusMatch[1]) : null;

    if (statusParam === "active") {
      bookings = bookings.filter(
        (b) => b.status === "pending" || b.status === "active",
      );
    } else if (statusParam === "past") {
      bookings = bookings.filter(
        (b) => b.status === "completed" || b.status === "cancelled",
      );
    }

    return {
      status: 200,
      ok: true,
      body: {
        items: bookings,
        total: bookings.length,
      },
    };
  }

  if (url.includes("/bookings/") && method === "GET") {
    // Get single booking
    const bookingId = url.split("/").pop()?.split("?")[0]; // Remove query params
    const booking = mockBookings.find((b) => b.id === bookingId);
    if (!booking) {
      return {
        status: 404,
        ok: false,
        body: { error: "Booking not found" },
      };
    }
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        data: booking,
        ...booking,
      },
    };
  }

  if (url.includes("/bookings") && method === "POST") {
    const lodge = lodgesSeed.find((item) => item.id === body?.lodgeId);
    const rent = lodge?.rent ?? 0;
    const agentFeePercent = Number(lodge?.agentFeePercent ?? 0);
    const agentFee = Math.round(rent * agentFeePercent) / 100;
    const serviceFee = Math.round(rent * 3) / 100;
    const totalAmount = rent + agentFee + serviceFee;
    const bookingId = "booking_" + Date.now();
    const escrowId = "escrow_" + Date.now();

    // Create booking
    const newBooking = {
      id: bookingId,
      studentId: MOCK_STUDENT.id,
      lodgeId: body?.lodgeId,
      lodge: lodge
        ? {
            id: lodge.id,
            title: lodge.title,
            rent: lodge.rent,
          }
        : {
            id: body?.lodgeId,
            title: "Selected lodge",
            rent,
          },
      status: "pending",
      moveInDate: body?.moveInDate,
      specialRequests: body?.specialRequests,
      rent,
      agentFeePercent,
      agentFee,
      serviceFee,
      totalAmount,
      escrow: {
        id: escrowId,
        bookingId,
        amount: totalAmount,
        status: "held",
        studentId: MOCK_STUDENT.id,
        landlordId: lodge?.landlordId ?? "landlord_unknown",
        createdAt: new Date().toISOString(),
        inspectionCode: "INSP-" + Date.now(),
        inspectionDeadline: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        isInspected: false,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add the new booking to the mock bookings array so it persists for GET requests
    mockBookings.push(newBooking);

    return {
      status: 201,
      ok: true,
      body: {
        success: true,
        message: "Booking created successfully",
        data: {
          booking: newBooking,
          escrow: newBooking.escrow,
        },
        booking: newBooking,
        escrow: newBooking.escrow,
      },
    };
  }

  if (url.includes("/cancel") && method === "POST") {
    const bookingId = url.split("/").slice(-2, -1)[0];
    const bookingIndex = mockBookings.findIndex(
      (booking) => booking.id === bookingId,
    );

    if (bookingIndex !== -1) {
      mockBookings[bookingIndex] = {
        ...mockBookings[bookingIndex],
        status: "cancelled",
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Booking cancelled successfully",
        data: { status: "cancelled" },
      },
    };
  }

  if (url.includes("/escrow") && method === "GET") {
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Escrow transaction fetched successfully",
        data: {
          id: "escrow_001",
          bookingId: body?.bookingId,
          amount: 5750000,
          currency: "NGN",
          status: "held",
          releaseDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      },
    };
  }

  // ==================== PAYMENT ENDPOINTS ====================
  if (
    (url.includes("/initialize-payment") || url.includes("/payments/init")) &&
    method === "POST"
  ) {
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Payment initialized successfully",
        data: {
          paymentId: "payment_" + Date.now(),
          paymentUrl: "https://paystack.com/pay/mock_payment_" + Date.now(),
          accessCode: "mock_access_code",
          reference: "mock_ref_" + Date.now(),
        },
      },
    };
  }

  if (url.includes("/verify-payment") && method === "POST") {
    // Payment verified: transition booking "pending" → "active"
    const bookingId = body?.bookingId;
    if (bookingId) {
      const bookingIndex = mockBookings.findIndex((b) => b.id === bookingId);
      if (
        bookingIndex !== -1 &&
        mockBookings[bookingIndex].status === "pending"
      ) {
        mockBookings[bookingIndex].status = "active";
        mockBookings[bookingIndex].updatedAt = new Date().toISOString();
      }
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Payment verified successfully. Booking is now active.",
        data: {
          status: "successful",
          amount: 5750000,
          currency: "NGN",
        },
      },
    };
  }

  // ==================== INSPECTION ENDPOINTS ====================
  if (
    (url.includes("/submit-inspection") ||
      url.includes("/approve-inspection")) &&
    method === "POST"
  ) {
    const parts = url.split("?")[0].split("/");
    const bookingId = parts[parts.length - 2];
    if (bookingId) {
      const bookingIndex = mockBookings.findIndex((b) => b.id === bookingId);
      if (bookingIndex !== -1) {
        mockBookings[bookingIndex].status = "completed";
        if (mockBookings[bookingIndex].escrow) {
          mockBookings[bookingIndex].escrow.status = "released";
          mockBookings[bookingIndex].escrow.isInspected = true;
          mockBookings[bookingIndex].escrow.releasedAt = new Date().toISOString();
        }
        mockBookings[bookingIndex].updatedAt = new Date().toISOString();
      }

      const lBooking = mockLandlordBookings.find((b) => b.id === bookingId);
      if (lBooking && lBooking.escrow) {
        lBooking.escrow.status = "released";
        lBooking.escrow.isInspected = true;
        lBooking.status = "confirmed";
      }
    }

    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message:
          "Inspection approved successfully! Booking completed & funds released to landlord.",
        data: {
          id: bookingId,
          status: "completed",
          submittedAt: new Date().toISOString(),
          escrow: {
            status: "released",
            isInspected: true,
            releasedAt: new Date().toISOString(),
          },
        },
      },
    };
  }

  // ==================== DISPUTE ENDPOINTS ====================
  if (
    (url.includes("/disputes") || url.includes("/dispute")) &&
    method === "POST"
  ) {
    const parts = url.split("?")[0].split("/");
    const bookingId = body?.bookingId || (parts[parts.length - 1] === "dispute" ? parts[parts.length - 2] : undefined);

    if (bookingId) {
      const bookingIndex = mockBookings.findIndex((b) => b.id === bookingId);
      if (bookingIndex !== -1) {
        mockBookings[bookingIndex].status = "disputed";
        if (mockBookings[bookingIndex].escrow) {
          mockBookings[bookingIndex].escrow.status = "disputed";
        }
        mockBookings[bookingIndex].updatedAt = new Date().toISOString();
      }

      const lBooking = mockLandlordBookings.find((b) => b.id === bookingId);
      if (lBooking) {
        lBooking.status = "rejected"; // or disputed
        if (lBooking.escrow) {
          lBooking.escrow.status = "disputed";
        }
      }
    }

    const disputeId = "dispute_" + Date.now();
    return {
      status: 201,
      ok: true,
      body: {
        success: true,
        message: "Dispute opened successfully. Escrow funds have been locked.",
        data: {
          id: disputeId,
          bookingId,
          status: "open",
          reason: body?.reason || body?.category || "Inspection issue",
          description: body?.description || "",
          createdAt: new Date().toISOString(),
        },
      },
    };
  }

  if (url.includes("/disputes") && method === "GET") {
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "Disputes fetched successfully",
        data: [],
        pagination: { total: 0, page: 1, pageSize: 20, totalPages: 0 },
      },
    };
  }

  // ==================== NOTIFICATIONS ENDPOINTS ====================
  if (
    url.includes("/notifications") &&
    !url.includes("/read") &&
    !url.includes("/clear") &&
    method === "GET"
  ) {
    const unreadCount = mockNotifications.filter((n) => !n.isRead).length;
    return {
      status: 200,
      ok: true,
      body: {
        items: mockNotifications,
        unreadCount,
        total: mockNotifications.length,
      },
    };
  }

  if (
    url.includes("/notifications") &&
    url.includes("/read") &&
    method === "POST"
  ) {
    // Extract notificationId from URL like /notifications/n_001/read
    const urlPath = url.split("?")[0]; // Remove query params
    const pathParts = urlPath.split("/").filter((p) => p); // Remove empty parts
    const notificationId = pathParts[pathParts.length - 2]; // Get second-to-last part (before "read")

    const notificationIndex = mockNotifications.findIndex(
      (n) => n.id === notificationId,
    );
    if (notificationIndex === -1) {
      return {
        status: 404,
        ok: false,
        body: { error: "Notification not found" },
      };
    }

    // Get the current notification
    const currentNotification = mockNotifications[notificationIndex] as any;

    // Create updated notification object with explicit properties
    const updatedNotification: any = {
      id: currentNotification.id,
      title: currentNotification.title,
      message: currentNotification.message,
      type: currentNotification.type,
      timestamp: currentNotification.timestamp,
      isRead: true,
    };

    // Only include data if it exists
    if (currentNotification.data) {
      updatedNotification.data = currentNotification.data;
    }

    // Update the array with the new object
    mockNotifications[notificationIndex] = updatedNotification as any;

    return {
      status: 200,
      ok: true,
      body: updatedNotification,
    };
  }

  if (url.includes("/notifications/clear") && method === "POST") {
    mockNotifications.forEach((_, index) => {
      const currentNotification = mockNotifications[index] as any;
      const updatedNotification: any = {
        id: currentNotification.id,
        title: currentNotification.title,
        message: currentNotification.message,
        type: currentNotification.type,
        timestamp: currentNotification.timestamp,
        isRead: true,
      };

      if (currentNotification.data) {
        updatedNotification.data = currentNotification.data;
      }

      mockNotifications[index] = updatedNotification as any;
    });
    return {
      status: 200,
      ok: true,
      body: {
        success: true,
        message: "All notifications cleared",
      },
    };
  }

  // No mock found for this endpoint
  return null;
};
