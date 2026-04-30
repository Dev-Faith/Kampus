# API Endpoints Reference

## Complete List of All API Endpoints

This document lists all endpoints implemented in the mock API and the real API specification your backend should follow.

---

## Authentication Endpoints

### 1. Send OTP

```
POST /auth/send-otp
```

**Request:**

```json
{
  "phone": "+2348123456789"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {
    "expiresIn": 300
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 2. Verify OTP

```
POST /auth/verify-otp
```

**Request:**

```json
{
  "phone": "+2348123456789",
  "code": "123456"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "accessToken": "mock_token_...",
    "refreshToken": "mock_refresh_...",
    "user": {
      /* Student object */
    },
    "expiresIn": 3600
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 3. Complete Profile

```
POST /auth/complete-profile
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "fullName": "Adebayo Okafor",
  "matricNumber": "21/0001",
  "department": "Computer Science",
  "profilePicture": null
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    /* Updated Student object */
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 4. Get Current User

```
GET /auth/me
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "User fetched successfully",
  "data": {
    /* Student object */
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 5. Logout

```
POST /auth/logout
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": {}
}
```

**Status:** ✅ Mocked in frontend

---

## Lodge Endpoints

### 6. Get Lodges (List with Pagination)

```
GET /lodges?page=1&pageSize=20&category=apartment&minPrice=100000&maxPrice=500000&search=lekki
```

**Query Parameters:**

- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)
- `category`: string (optional) - "apartment", "room", "lodge", "hostel", "premium", "flat"
- `minPrice`: number (optional)
- `maxPrice`: number (optional)
- `search`: string (optional)

**Mock Response:**

```json
{
  "success": true,
  "message": "Lodges fetched successfully",
  "data": [
    /* Array of Lodge objects */
  ],
  "pagination": {
    "total": 5,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 7. Get Single Lodge

```
GET /lodges/{lodgeId}
```

**Path Parameters:**

- `lodgeId`: string

**Mock Response:**

```json
{
  "success": true,
  "message": "Lodge fetched successfully",
  "data": {
    /* Single Lodge object */
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 8. Get Amenities

```
GET /amenities
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Amenities fetched successfully",
  "data": [
    { "id": "prepaid_meter", "name": "Prepaid Meter" },
    { "id": "borehole", "name": "Borehole" },
    { "id": "starlink", "name": "Starlink Internet" },
    { "id": "ac", "name": "Air Conditioning" },
    { "id": "kitchen", "name": "Kitchen" },
    { "id": "parking", "name": "Parking Space" },
    { "id": "security", "name": "24/7 Security" },
    { "id": "generator", "name": "Generator" },
    { "id": "pool", "name": "Swimming Pool" },
    { "id": "gym", "name": "Gym" }
  ]
}
```

**Status:** ✅ Mocked in frontend

---

### 9. Save Lodge

```
POST /lodges/{lodgeId}/save
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Lodge saved successfully",
  "data": { "saved": true }
}
```

**Status:** ✅ Mocked in frontend

---

### 10. Unsave Lodge

```
POST /lodges/{lodgeId}/unsave
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Lodge removed from saved",
  "data": { "saved": false }
}
```

**Status:** ✅ Mocked in frontend

---

### 11. Rate Lodge

```
POST /lodges/{lodgeId}/rate
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "rating": 4.5,
  "review": "Great property, highly recommended"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Rating submitted successfully",
  "data": { "rating": 4.5 }
}
```

**Status:** ✅ Mocked in frontend

---

## Booking Endpoints

### 12. Get Bookings

```
GET /bookings?page=1&pageSize=20&status=confirmed
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Query Parameters:**

- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)
- `status`: string (optional) - "pending", "confirmed", "cancelled", "completed"

**Mock Response:**

```json
{
  "success": true,
  "message": "Bookings fetched successfully",
  "data": [
    /* Array of Booking objects */
  ],
  "pagination": {
    "total": 2,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 13. Get Single Booking

```
GET /bookings/{bookingId}
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Booking fetched successfully",
  "data": {
    /* Single Booking object */
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 14. Create Booking

```
POST /bookings
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "lodgeId": "lodge_001",
  "checkInDate": "2025-05-01T00:00:00Z",
  "checkOutDate": "2025-05-30T00:00:00Z"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "id": "booking_new",
    "lodgeId": "lodge_001",
    "studentId": "student_123",
    "checkInDate": "2025-05-01T00:00:00Z",
    "checkOutDate": "2025-05-30T00:00:00Z",
    "duration": 29,
    "totalPrice": 7250000,
    "currency": "NGN",
    "status": "pending",
    "paymentStatus": "pending",
    "createdAt": "2025-04-28T10:00:00Z"
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 15. Cancel Booking

```
POST /bookings/{bookingId}/cancel
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "reason": "Change of plans"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": { "status": "cancelled" }
}
```

**Status:** ✅ Mocked in frontend

---

## Payment Endpoints

### 16. Initialize Payment

```
POST /payments/initialize
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "bookingId": "booking_001",
  "amount": 5750000,
  "currency": "NGN",
  "gateway": "paystack"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Payment initialized successfully",
  "data": {
    "paymentId": "payment_001",
    "paymentUrl": "https://paystack.com/pay/...",
    "accessCode": "access_code",
    "reference": "payment_ref"
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 17. Verify Payment

```
POST /payments/verify
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "reference": "payment_ref",
  "gateway": "paystack"
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Payment verified successfully",
  "data": {
    "status": "successful",
    "amount": 5750000,
    "currency": "NGN"
  }
}
```

**Status:** ✅ Mocked in frontend

---

## Escrow Endpoints

### 18. Get Escrow Transaction

```
GET /payments/{bookingId}/escrow
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Escrow transaction fetched successfully",
  "data": {
    "id": "escrow_001",
    "bookingId": "booking_001",
    "amount": 5750000,
    "currency": "NGN",
    "status": "held",
    "releaseDate": "2025-05-30T00:00:00Z"
  }
}
```

**Status:** ✅ Mocked in frontend

---

## Inspection Endpoints

### 19. Submit Inspection

```
POST /inspections/submit
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "bookingId": "booking_001",
  "notes": "Property in excellent condition",
  "photos": ["photo_url_1", "photo_url_2"],
  "verified": true
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Inspection submitted successfully",
  "data": {
    "status": "completed",
    "submittedAt": "2025-05-01T10:00:00Z",
    "notes": "Property in excellent condition"
  }
}
```

**Status:** ✅ Mocked in frontend

---

## Dispute Endpoints

### 20. Initiate Dispute

```
POST /disputes
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Request:**

```json
{
  "bookingId": "booking_001",
  "reason": "Property not as described",
  "description": "Detailed description of the issue",
  "evidence": ["photo_1", "photo_2"]
}
```

**Mock Response:**

```json
{
  "success": true,
  "message": "Dispute initiated successfully",
  "data": {
    "id": "dispute_001",
    "bookingId": "booking_001",
    "status": "open",
    "createdAt": "2025-05-01T10:00:00Z"
  }
}
```

**Status:** ✅ Mocked in frontend

---

### 21. Get Disputes

```
GET /disputes?page=1&pageSize=20&status=open
```

**Headers:**

```
Authorization: Bearer {accessToken}
```

**Query Parameters:**

- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)
- `status`: string (optional) - "open", "resolved", "closed"

**Mock Response:**

```json
{
  "success": true,
  "message": "Disputes fetched successfully",
  "data": [
    /* Array of Dispute objects */
  ],
  "pagination": {
    "total": 0,
    "page": 1,
    "pageSize": 20,
    "totalPages": 0
  }
}
```

**Status:** ✅ Mocked in frontend

---

## Type Definitions

### Student

```typescript
{
  id: string;
  phone: string;
  email: string;
  fullName: string;
  matricNumber: string;
  department: string;
  school: string;
  profilePicture?: string;
  savedLodges: string[];
  createdAt: string;
  updatedAt: string;
}
```

### Lodge

```typescript
{
  id: string;
  title: string;
  description: string;
  address: string;
  city: string;
  state: string;
  category: "apartment" | "room" | "lodge" | "hostel" | "premium" | "flat";
  price: number;
  currency: string;
  images: string[];
  amenities: string[];
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  landlord: Landlord;
  rating: number;
  totalReviews: number;
  available: boolean;
  createdAt: string;
  updatedAt: string;
}
```

### Booking

```typescript
{
  id: string;
  studentId: string;
  lodgeId: string;
  checkInDate: string;
  checkOutDate: string;
  duration: number;
  totalPrice: number;
  currency: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  inspectionStatus: "pending" | "completed" | "failed" | "not_required";
  inspectionDate?: string;
  landlordApproval: "pending" | "approved" | "rejected";
  createdAt: string;
  updatedAt: string;
}
```

---

## Summary

**Total Endpoints:** 21  
**Mocked:** 21 ✅  
**Ready for Backend:** All

All endpoints are fully mocked and can be tested with the frontend immediately. When your backend is ready, implement these endpoints with the exact response format shown above.

---

## Next Steps

1. **For Frontend Dev:** Use mock API (`ENABLE_MOCK_API = true`)
2. **For Backend Dev:** Implement these 21 endpoints with the specified response format
3. **Integration:** Switch to real API (`ENABLE_MOCK_API = false`) once backend is ready
