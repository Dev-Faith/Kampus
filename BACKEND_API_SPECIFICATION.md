# Kampus Backend API Specification

**Document Version**: 1.0  
**Date**: May 2026  
**Target Framework**: NestJS  
**Database**: PostgreSQL (recommended)

---

## Table of Contents

1. [Base Configuration](#base-configuration)
2. [Authentication & Authorization](#authentication--authorization)
3. [Error Handling](#error-handling)
4. [User Management](#user-management)
5. [Authentication Endpoints](#authentication-endpoints)
6. [Lodge/Property Management](#lodgeproperty-management)
7. [Booking & Escrow System](#booking--escrow-system)
8. [Landlord Portal Endpoints](#landlord-portal-endpoints)
9. [Admin Endpoints (Future)](#admin-endpoints-future)
10. [Database Schema](#database-schema)

---

## Base Configuration

### API Base URL

```
http://localhost:3000/api (Development)
https://api.kampus.ng (Production)
```

### Headers

All requests must include:

```
Content-Type: application/json
Authorization: Bearer {accessToken}  (except for public endpoints)
```

### HTTP Status Codes

```
200 OK                  - Request successful
201 Created             - Resource created successfully
204 No Content          - Successful request, no content to return
400 Bad Request         - Invalid request parameters
401 Unauthorized        - Missing or invalid authentication
403 Forbidden           - Authenticated but not authorized
404 Not Found           - Resource not found
409 Conflict            - Resource already exists
422 Unprocessable       - Validation error
429 Too Many Requests   - Rate limit exceeded
500 Internal Server     - Server error
502 Bad Gateway         - API gateway error
503 Service Unavailable - Service temporarily unavailable
```

---

## Authentication & Authorization

### Token Strategy

- **Access Token**: JWT, expires in 15 minutes
- **Refresh Token**: JWT, expires in 7 days
- **Storage**: Sent in HTTP-only cookies (recommended) OR Authorization header

### JWT Payload

```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "role": "student|landlord|admin",
  "iat": 1234567890,
  "exp": 1234567890
}
```

### Auth Flow Sequence

```
1. Login/OTP Request → Generate tokens + Return accessToken & refreshToken
2. Frontend stores tokens (AsyncStorage)
3. Frontend includes accessToken in Authorization header
4. On 401 response → Frontend calls /auth/refresh with refreshToken
5. Backend validates refreshToken → Return new accessToken
6. Frontend retries original request
```

---

## Error Handling

### Standard Error Response Format

All errors must follow this format:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Descriptive error message",
  "error": "ERROR_CODE", // Machine-readable error code
  "errors": [
    {
      "field": "email",
      "message": "Email already exists"
    }
  ],
  "timestamp": "2026-05-05T10:30:00Z"
}
```

### Success Response Format

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Request successful",
  "data": {}
}
```

### Common Error Codes

```
INVALID_CREDENTIALS        - Login failed
USER_NOT_FOUND             - User does not exist
USER_ALREADY_EXISTS        - User already registered
INVALID_OTP                - OTP code incorrect or expired
INVALID_TOKEN              - Token validation failed
TOKEN_EXPIRED              - Token has expired
UNAUTHORIZED               - Not authenticated
FORBIDDEN                  - Not authorized for this action
VALIDATION_ERROR           - Request validation failed
RESOURCE_NOT_FOUND         - Requested resource not found
CONFLICT                   - Resource conflict (e.g., duplicate)
INTERNAL_ERROR             - Unexpected server error
```

---

## User Management

### User Roles

```
- student: End user booking lodges
- landlord: Property owner managing bookings
- admin: Platform administrator (future)
```

### User Types

#### Student

```
- Can browse lodges
- Can make bookings
- Can submit disputes
- Can view bookings
- Cannot list properties
```

#### Landlord

```
- Can create properties
- Can confirm/reject bookings
- Can view statistics
- Can withdraw earnings
- Cannot make bookings as student
```

---

## Authentication Endpoints

### 1. Send OTP

**Endpoint**: `POST /auth/send-otp`  
**Auth Required**: No  
**Rate Limit**: 3 requests per hour per phone

**Request**:

```json
{
  "phone": "+2348012345678",
  "userType": "student|landlord"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "requestId": "req_1234567890",
    "expiresIn": 300,
    "message": "OTP sent to phone"
  }
}
```

**Errors**:

- `INVALID_PHONE` - Phone format invalid
- `RATE_LIMITED` - Too many requests
- `INTERNAL_ERROR` - SMS service unavailable

---

### 2. Verify OTP

**Endpoint**: `POST /auth/verify-otp`  
**Auth Required**: No  
**Rate Limit**: 5 attempts per OTP code

**Request**:

```json
{
  "phone": "+2348012345678",
  "code": "123456"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "user": {
      "id": "user_1234567890",
      "phone": "+2348012345678",
      "email": null,
      "fullName": null,
      "profilePicture": null,
      "createdAt": "2026-05-05T10:00:00Z",
      "updatedAt": "2026-05-05T10:00:00Z"
    },
    "requiresProfileSetup": true
  }
}
```

**Errors**:

- `INVALID_OTP` - Wrong code
- `OTP_EXPIRED` - Code expired (> 5 min)
- `USER_NOT_FOUND` - Phone not registered
- `TOO_MANY_ATTEMPTS` - Too many failed attempts

---

### 3. Login with Password

**Endpoint**: `POST /auth/login`  
**Auth Required**: No  
**Rate Limit**: 5 attempts per 15 minutes per email/phone

**Request**:

```json
{
  "emailOrPhone": "user@university.edu.ng",
  "password": "secure_password"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "user": {
      "id": "user_1234567890",
      "email": "user@university.edu.ng",
      "phone": "+2348012345678",
      "fullName": "Ahmed Hassan",
      "matricNumber": "UNIV/2022/001",
      "department": "Computer Science",
      "profilePicture": "https://...",
      "createdAt": "2026-05-05T10:00:00Z",
      "updatedAt": "2026-05-05T10:00:00Z"
    }
  }
}
```

**Errors**:

- `INVALID_CREDENTIALS` - Wrong email/phone or password
- `USER_NOT_FOUND` - No account with this email/phone
- `ACCOUNT_LOCKED` - Too many login attempts
- `ACCOUNT_DISABLED` - Account suspended

---

### 4. Complete Profile (Student)

**Endpoint**: `PUT /auth/profile`  
**Auth Required**: Yes  
**Role**: student

**Request**:

```json
{
  "fullName": "Ahmed Hassan",
  "matricNumber": "UNIV/2022/001",
  "department": "Computer Science",
  "profilePicture": "https://..." or base64 string (optional)
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "user_1234567890",
    "email": "user@university.edu.ng",
    "phone": "+2348012345678",
    "fullName": "Ahmed Hassan",
    "matricNumber": "UNIV/2022/001",
    "department": "Computer Science",
    "profilePicture": "https://...",
    "createdAt": "2026-05-05T10:00:00Z",
    "updatedAt": "2026-05-05T10:01:00Z"
  }
}
```

**Errors**:

- `INVALID_PROFILE_DATA` - Validation failed
- `MATRIC_ALREADY_EXISTS` - Matric number already used
- `UNAUTHORIZED` - Not authenticated

---

### 5. Refresh Token

**Endpoint**: `POST /auth/refresh`  
**Auth Required**: No (but requires refresh token in body)

**Request**:

```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

**Errors**:

- `INVALID_TOKEN` - Invalid refresh token
- `TOKEN_EXPIRED` - Refresh token expired
- `UNAUTHORIZED` - Cannot refresh

---

### 6. Logout

**Endpoint**: `POST /auth/logout`  
**Auth Required**: Yes

**Request**:

```json
{
  "refreshToken": "eyJhbGc..." (optional, for token blacklisting)
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

### 7. Get Current User

**Endpoint**: `GET /auth/me`  
**Auth Required**: Yes

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "user_1234567890",
    "email": "user@university.edu.ng",
    "phone": "+2348012345678",
    "fullName": "Ahmed Hassan",
    "matricNumber": "UNIV/2022/001",
    "department": "Computer Science",
    "profilePicture": "https://...",
    "role": "student",
    "createdAt": "2026-05-05T10:00:00Z",
    "updatedAt": "2026-05-05T10:01:00Z"
  }
}
```

---

## Lodge/Property Management

### 1. Get All Lodges

**Endpoint**: `GET /lodges`  
**Auth Required**: No  
**Query Parameters**:

- `page`: integer (default: 1)
- `pageSize`: integer (default: 20, max: 100)
- `search`: string (optional, searches title + description + city)
- `city`: string (optional, filter by city)
- `minPrice`: number (optional, in Naira)
- `maxPrice`: number (optional, in Naira)
- `amenities`: string (optional, comma-separated amenity IDs)
- `category`: string (optional)
- `distance`: number (optional, distance from campus in km)
- `sortBy`: string (optional, "price_asc", "price_desc", "rating", "new")

**Response** (200):

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "lodge_1234567890",
        "title": "Modern 2-Bedroom Apartment",
        "description": "Furnished modern apartment...",
        "category": "Apartment",
        "city": "Lagos",
        "state": "Lagos",
        "address": "123 Main Street, Yaba",
        "latitude": 6.5244,
        "longitude": 3.3792,
        "distanceToCampus": 2.5,
        "numberOfRooms": 2,
        "capacity": 4,
        "rent": 150000,
        "serviceFee": 7500,
        "images": [
          {
            "id": "img_1",
            "url": "https://...",
            "isPrimary": true
          }
        ],
        "amenities": [
          {
            "id": "amenity_1",
            "name": "Prepaid Meter",
            "icon": "bolt"
          }
        ],
        "landlord": {
          "id": "landlord_1",
          "fullName": "John Doe",
          "rating": 4.8,
          "reviewCount": 25,
          "isVerified": true
        },
        "saved": false,
        "createdAt": "2026-05-01T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 250,
      "totalPages": 13,
      "hasMore": true
    }
  }
}
```

---

### 2. Search Lodges

**Endpoint**: `GET /lodges/search`  
**Auth Required**: No  
**Query Parameters**:

- `q`: string (search query)
- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)

**Response**: Same as Get All Lodges

---

### 3. Get Lodge by ID

**Endpoint**: `GET /lodges/{id}`  
**Auth Required**: No

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "lodge_1234567890",
    "title": "Modern 2-Bedroom Apartment",
    "description": "Furnished modern apartment with all amenities...",
    "category": "Apartment",
    "city": "Lagos",
    "state": "Lagos",
    "address": "123 Main Street, Yaba",
    "latitude": 6.5244,
    "longitude": 3.3792,
    "distanceToCampus": 2.5,
    "numberOfRooms": 2,
    "capacity": 4,
    "rent": 150000,
    "serviceFee": 7500,
    "images": [
      {
        "id": "img_1",
        "url": "https://...",
        "isPrimary": true
      },
      {
        "id": "img_2",
        "url": "https://...",
        "isPrimary": false
      }
    ],
    "amenities": [
      {
        "id": "amenity_1",
        "name": "Prepaid Meter",
        "icon": "bolt"
      },
      {
        "id": "amenity_2",
        "name": "Borehole",
        "icon": "water"
      }
    ],
    "landlord": {
      "id": "landlord_1",
      "fullName": "John Doe",
      "email": "john@example.com",
      "phone": "+2348012345678",
      "rating": 4.8,
      "reviewCount": 25,
      "isVerified": true,
      "profilePicture": "https://..."
    },
    "rules": [
      "No smoking",
      "No loud music after 10 PM",
      "Guests must be approved"
    ],
    "availableFrom": "2026-06-01",
    "occupancyStatus": "available",
    "saved": false,
    "reviews": [
      {
        "id": "review_1",
        "rating": 5,
        "comment": "Great property!",
        "author": "Student Name",
        "createdAt": "2026-04-01T10:00:00Z"
      }
    ],
    "createdAt": "2026-05-01T10:00:00Z",
    "updatedAt": "2026-05-01T10:00:00Z"
  }
}
```

---

### 4. Get Amenities

**Endpoint**: `GET /amenities`  
**Auth Required**: No

**Response** (200):

```json
{
  "success": true,
  "data": [
    {
      "id": "amenity_1",
      "name": "Prepaid Meter",
      "icon": "bolt",
      "category": "utilities"
    },
    {
      "id": "amenity_2",
      "name": "Borehole",
      "icon": "water",
      "category": "utilities"
    },
    {
      "id": "amenity_3",
      "name": "Starlink Internet",
      "icon": "wifi",
      "category": "connectivity"
    },
    {
      "id": "amenity_4",
      "name": "Air Conditioning",
      "icon": "ac-unit",
      "category": "comfort"
    },
    {
      "id": "amenity_5",
      "name": "Kitchen",
      "icon": "local-dining",
      "category": "facilities"
    },
    {
      "id": "amenity_6",
      "name": "Parking Space",
      "icon": "parking",
      "category": "facilities"
    },
    {
      "id": "amenity_7",
      "name": "24/7 Security",
      "icon": "security",
      "category": "security"
    },
    {
      "id": "amenity_8",
      "name": "Generator",
      "icon": "power",
      "category": "utilities"
    },
    {
      "id": "amenity_9",
      "name": "Swimming Pool",
      "icon": "pool",
      "category": "facilities"
    },
    {
      "id": "amenity_10",
      "name": "Gym",
      "icon": "fitness-center",
      "category": "facilities"
    }
  ]
}
```

---

### 5. Save Lodge

**Endpoint**: `POST /lodges/{id}/save`  
**Auth Required**: Yes  
**Role**: student

**Response** (200):

```json
{
  "success": true,
  "message": "Lodge saved successfully"
}
```

---

### 6. Unsave Lodge

**Endpoint**: `DELETE /lodges/{id}/save`  
**Auth Required**: Yes  
**Role**: student

**Response** (200):

```json
{
  "success": true,
  "message": "Lodge unsaved successfully"
}
```

---

### 7. Get Saved Lodges

**Endpoint**: `GET /lodges/saved`  
**Auth Required**: Yes  
**Role**: student  
**Query Parameters**:

- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)

**Response**: Same format as Get All Lodges

---

## Booking & Escrow System

### 1. Create Booking

**Endpoint**: `POST /bookings`  
**Auth Required**: Yes  
**Role**: student

**Request**:

```json
{
  "lodgeId": "lodge_1234567890",
  "moveInDate": "2026-06-01",
  "specialRequests": "Please provide extra bedding"
}
```

**Response** (201):

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": "booking_1234567890",
      "studentId": "student_1",
      "lodgeId": "lodge_1234567890",
      "lodge": {
        "id": "lodge_1234567890",
        "title": "Modern 2-Bedroom Apartment",
        "rent": 150000
      },
      "status": "pending",
      "moveInDate": "2026-06-01",
      "specialRequests": "Please provide extra bedding",
      "rent": 150000,
      "serviceFee": 7500,
      "totalAmount": 157500,
      "paymentReference": null,
      "createdAt": "2026-05-05T10:00:00Z",
      "updatedAt": "2026-05-05T10:00:00Z"
    },
    "escrow": {
      "id": "escrow_1234567890",
      "bookingId": "booking_1234567890",
      "amount": 157500,
      "status": "pending",
      "studentId": "student_1",
      "landlordId": "landlord_1",
      "inspectionCode": "INSP-A1B2C3D4",
      "inspectionDeadline": "2026-06-15",
      "isInspected": false,
      "createdAt": "2026-05-05T10:00:00Z"
    },
    "paymentUrl": "https://paystack.com/pay/..." (optional, for payment gateway)
  }
}
```

**Errors**:

- `LODGE_NOT_FOUND` - Lodge doesn't exist
- `LODGE_BOOKED` - Lodge already fully booked
- `INVALID_DATE` - Move-in date in the past
- `UNAUTHORIZED` - Not authenticated

---

### 2. Get Bookings (Student)

**Endpoint**: `GET /bookings`  
**Auth Required**: Yes  
**Role**: student  
**Query Parameters**:

- `status`: string (optional, "pending", "confirmed", "active", "completed", "cancelled")
- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "booking_1234567890",
        "studentId": "student_1",
        "lodgeId": "lodge_1234567890",
        "lodge": {
          "id": "lodge_1234567890",
          "title": "Modern 2-Bedroom Apartment",
          "rent": 150000
        },
        "status": "pending",
        "moveInDate": "2026-06-01",
        "specialRequests": "Please provide extra bedding",
        "rent": 150000,
        "serviceFee": 7500,
        "totalAmount": 157500,
        "escrow": {
          "id": "escrow_1234567890",
          "amount": 157500,
          "status": "pending",
          "inspectionCode": "INSP-A1B2C3D4",
          "inspectionDeadline": "2026-06-15",
          "isInspected": false
        },
        "createdAt": "2026-05-05T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 5,
      "totalPages": 1
    }
  }
}
```

---

### 3. Get Booking Details

**Endpoint**: `GET /bookings/{id}`  
**Auth Required**: Yes  
**Role**: student, landlord

**Response** (200): Single booking object (see Get Bookings response)

---

### 4. Cancel Booking

**Endpoint**: `POST /bookings/{id}/cancel`  
**Auth Required**: Yes  
**Role**: student

**Request**:

```json
{
  "reason": "Changed plans"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "booking_1234567890",
    "status": "cancelled",
    "updatedAt": "2026-05-05T10:05:00Z"
  }
}
```

**Errors**:

- `BOOKING_NOT_FOUND` - Booking doesn't exist
- `INVALID_STATUS` - Booking cannot be cancelled (already completed, etc.)

---

### 5. Verify Inspection Code

**Endpoint**: `POST /bookings/{id}/approve-inspection`  
**Auth Required**: Yes  
**Role**: student

**Request**:

```json
{
  "inspectionCode": "INSP-A1B2C3D4"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Inspection approved, funds released to landlord",
  "data": {
    "id": "booking_1234567890",
    "status": "completed",
    "escrow": {
      "id": "escrow_1234567890",
      "status": "released",
      "releasedAt": "2026-05-05T10:05:00Z"
    }
  }
}
```

**Errors**:

- `INVALID_CODE` - Wrong inspection code
- `CODE_EXPIRED` - Inspection deadline passed
- `UNAUTHORIZED` - Not the booking owner

---

### 6. Initiate Dispute

**Endpoint**: `POST /bookings/{id}/dispute`  
**Auth Required**: Yes  
**Role**: student

**Request**:

```json
{
  "reason": "Property condition not as described",
  "evidence": [
    {
      "type": "image",
      "url": "https://..."
    }
  ]
}
```

**Response** (201):

```json
{
  "success": true,
  "data": {
    "id": "dispute_1234567890",
    "bookingId": "booking_1234567890",
    "escrowId": "escrow_1234567890",
    "studentId": "student_1",
    "landlordId": "landlord_1",
    "reason": "Property condition not as described",
    "evidence": [
      {
        "id": "ev_1",
        "type": "image",
        "url": "https://..."
      }
    ],
    "status": "open",
    "createdAt": "2026-05-05T10:00:00Z"
  }
}
```

**Errors**:

- `BOOKING_NOT_FOUND` - Booking doesn't exist
- `INSPECTION_NOT_EXPIRED` - Can only dispute after inspection period
- `DISPUTE_EXISTS` - Dispute already exists for this booking

---

### 7. Get Escrow Details

**Endpoint**: `GET /escrow/{id}`  
**Auth Required**: Yes

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "escrow_1234567890",
    "bookingId": "booking_1234567890",
    "amount": 157500,
    "status": "held",
    "studentId": "student_1",
    "landlordId": "landlord_1",
    "inspectionCode": "INSP-A1B2C3D4",
    "inspectionDeadline": "2026-06-15",
    "isInspected": false,
    "createdAt": "2026-05-05T10:00:00Z"
  }
}
```

---

## Landlord Portal Endpoints

### 1. Complete Landlord Profile

**Endpoint**: `PUT /landlords/profile`  
**Auth Required**: Yes  
**Role**: landlord

**Request**:

```json
{
  "fullName": "John Doe",
  "businessName": "JD Properties",
  "businessRegistration": "BN/2024/001",
  "bankName": "Zenith Bank",
  "bankAccountNumber": "1234567890",
  "bankAccountName": "John Doe",
  "bvn": "12345678901",
  "profilePicture": "https://..." (optional)
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "landlord_1",
    "fullName": "John Doe",
    "email": "john@example.com",
    "phone": "+2348012345678",
    "profilePicture": "https://...",
    "isVerified": false,
    "kycStatus": "pending",
    "rating": 0,
    "reviewCount": 0,
    "businessName": "JD Properties",
    "businessRegistration": "BN/2024/001",
    "bankName": "Zenith Bank",
    "bankAccountNumber": "****7890",
    "bankAccountName": "John Doe",
    "createdAt": "2026-05-05T10:00:00Z",
    "updatedAt": "2026-05-05T10:01:00Z"
  }
}
```

---

### 2. Get Landlord Profile

**Endpoint**: `GET /landlords/profile`  
**Auth Required**: Yes  
**Role**: landlord

**Response** (200): Landlord profile object (same as above)

---

### 3. Create Property

**Endpoint**: `POST /landlords/properties`  
**Auth Required**: Yes  
**Role**: landlord

**Request**:

```json
{
  "title": "Modern 2-Bedroom Apartment",
  "description": "Furnished modern apartment...",
  "category": "Apartment",
  "city": "Lagos",
  "state": "Lagos",
  "address": "123 Main Street, Yaba",
  "latitude": 6.5244,
  "longitude": 3.3792,
  "distanceToCampus": 2.5,
  "numberOfRooms": 2,
  "capacity": 4,
  "rent": 150000,
  "serviceFee": 7500,
  "amenities": ["amenity_1", "amenity_2"],
  "images": [
    {
      "url": "https://...",
      "isPrimary": true
    }
  ]
}
```

**Response** (201):

```json
{
  "success": true,
  "data": {
    "id": "lodge_1234567890",
    "landlordId": "landlord_1",
    "title": "Modern 2-Bedroom Apartment",
    "description": "Furnished modern apartment...",
    "category": "Apartment",
    "city": "Lagos",
    "state": "Lagos",
    "address": "123 Main Street, Yaba",
    "latitude": 6.5244,
    "longitude": 3.3792,
    "distanceToCampus": 2.5,
    "numberOfRooms": 2,
    "capacity": 4,
    "rent": 150000,
    "serviceFee": 7500,
    "status": "available",
    "amenities": ["amenity_1", "amenity_2"],
    "images": [
      {
        "id": "img_1",
        "url": "https://...",
        "isPrimary": true
      }
    ],
    "createdAt": "2026-05-05T10:00:00Z",
    "updatedAt": "2026-05-05T10:00:00Z"
  }
}
```

---

### 4. Update Property

**Endpoint**: `PATCH /landlords/properties/{id}`  
**Auth Required**: Yes  
**Role**: landlord

**Request**: Same fields as Create Property (all optional)

**Response** (200): Updated property object

---

### 5. Delete Property

**Endpoint**: `DELETE /landlords/properties/{id}`  
**Auth Required**: Yes  
**Role**: landlord

**Response** (204): No content

---

### 6. Get Landlord Properties

**Endpoint**: `GET /landlords/properties`  
**Auth Required**: Yes  
**Role**: landlord  
**Query Parameters**:

- `status`: string (optional, "available", "booked", "maintenance")
- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "lodge_1234567890",
        "landlordId": "landlord_1",
        "title": "Modern 2-Bedroom Apartment",
        "status": "available",
        "pendingBookings": 2,
        "confirmedBookings": 1,
        "occupancyRate": 25,
        "monthlyRevenue": 150000,
        "rent": 150000,
        "city": "Lagos",
        "createdAt": "2026-05-05T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 5
    }
  }
}
```

---

### 7. Get Landlord Bookings

**Endpoint**: `GET /landlords/bookings`  
**Auth Required**: Yes  
**Role**: landlord  
**Query Parameters**:

- `status`: string (optional, "pending", "confirmed", "rejected")
- `page`: integer (default: 1)
- `pageSize`: integer (default: 20)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "booking_1234567890",
        "lodgeId": "lodge_1234567890",
        "tenantId": "student_1",
        "tenantName": "Ahmed Hassan",
        "tenantEmail": "ahmed@university.edu.ng",
        "tenantPhone": "+2348012345678",
        "moveInDate": "2026-06-01",
        "specialRequests": "Please provide extra bedding",
        "estimatedRent": 150000,
        "serviceFee": 7500,
        "totalPrice": 157500,
        "status": "pending",
        "createdAt": "2026-05-05T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 3,
      "pendingCount": 1
    }
  }
}
```

---

### 8. Confirm Booking

**Endpoint**: `POST /landlords/bookings/{id}/confirm`  
**Auth Required**: Yes  
**Role**: landlord

**Request**:

```json
{
  "action": "confirm",
  "message": "Welcome! Booking confirmed." (optional)
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "booking_1234567890",
    "status": "confirmed",
    "updatedAt": "2026-05-05T10:05:00Z"
  }
}
```

---

### 9. Reject Booking

**Endpoint**: `POST /landlords/bookings/{id}/reject`  
**Auth Required**: Yes  
**Role**: landlord

**Request**:

```json
{
  "action": "reject",
  "message": "Property already booked" (optional)
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "id": "booking_1234567890",
    "status": "rejected",
    "updatedAt": "2026-05-05T10:05:00Z"
  }
}
```

---

### 10. Get Landlord Dashboard Stats

**Endpoint**: `GET /landlords/stats`  
**Auth Required**: Yes  
**Role**: landlord

**Response** (200):

```json
{
  "success": true,
  "data": {
    "totalProperties": 5,
    "availableProperties": 3,
    "bookedProperties": 1,
    "maintenanceProperties": 1,
    "totalBookings": 12,
    "pendingConfirmations": 2,
    "confirmedBookings": 10,
    "revenue": 1500000,
    "averageRating": 4.8,
    "reviewCount": 25
  }
}
```

---

## Admin Endpoints (Future)

To be implemented in Phase 2. Structure:

- `GET /admin/users` - List all users
- `GET /admin/properties` - List all properties
- `POST /admin/properties/{id}/verify` - Verify property
- `GET /admin/disputes` - List disputes
- `POST /admin/disputes/{id}/resolve` - Resolve dispute
- `GET /admin/analytics` - Platform analytics

---

## Database Schema

### Users Table

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(20) UNIQUE NOT NULL,
  fullName VARCHAR(255),
  profilePicture VARCHAR(500),
  password_hash VARCHAR(255),
  role ENUM('student', 'landlord', 'admin') NOT NULL,
  isActive BOOLEAN DEFAULT true,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Students Table

```sql
CREATE TABLE students (
  id UUID PRIMARY KEY,
  userId UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  matricNumber VARCHAR(50) UNIQUE,
  department VARCHAR(255),
  university VARCHAR(255),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Landlords Table

```sql
CREATE TABLE landlords (
  id UUID PRIMARY KEY,
  userId UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  businessName VARCHAR(255),
  businessRegistration VARCHAR(100),
  bankName VARCHAR(255),
  bankAccountNumber VARCHAR(20),
  bankAccountName VARCHAR(255),
  bvn VARCHAR(11),
  isVerified BOOLEAN DEFAULT false,
  kycStatus ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  rating DECIMAL(3,2) DEFAULT 0,
  reviewCount INTEGER DEFAULT 0,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Lodges Table

```sql
CREATE TABLE lodges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landlordId UUID NOT NULL REFERENCES landlords(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  city VARCHAR(100),
  state VARCHAR(100),
  address VARCHAR(500),
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  distanceToCampus DECIMAL(5,2),
  numberOfRooms INTEGER,
  capacity INTEGER,
  rent DECIMAL(15,2) NOT NULL,
  serviceFee DECIMAL(15,2),
  status ENUM('available', 'booked', 'maintenance') DEFAULT 'available',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Bookings Table

```sql
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studentId UUID NOT NULL REFERENCES students(id),
  lodgeId UUID NOT NULL REFERENCES lodges(id),
  moveInDate DATE NOT NULL,
  specialRequests TEXT,
  rent DECIMAL(15,2),
  serviceFee DECIMAL(15,2),
  totalAmount DECIMAL(15,2),
  status ENUM('pending', 'confirmed', 'active', 'completed', 'cancelled') DEFAULT 'pending',
  paymentReference VARCHAR(100),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Escrow Transactions Table

```sql
CREATE TABLE escrow_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bookingId UUID NOT NULL REFERENCES bookings(id),
  amount DECIMAL(15,2) NOT NULL,
  status ENUM('pending', 'held', 'released', 'refunded') DEFAULT 'pending',
  inspectionCode VARCHAR(50) UNIQUE,
  inspectionDeadline DATE,
  isInspected BOOLEAN DEFAULT false,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  releasedAt TIMESTAMP
);
```

### Amenities Table

```sql
CREATE TABLE amenities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  icon VARCHAR(50),
  category VARCHAR(50),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Lodge Amenities Junction Table

```sql
CREATE TABLE lodge_amenities (
  lodgeId UUID NOT NULL REFERENCES lodges(id) ON DELETE CASCADE,
  amenityId UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (lodgeId, amenityId)
);
```

### Disputes Table

```sql
CREATE TABLE disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bookingId UUID NOT NULL REFERENCES bookings(id),
  studentId UUID NOT NULL REFERENCES students(id),
  landlordId UUID NOT NULL REFERENCES landlords(id),
  reason TEXT NOT NULL,
  status ENUM('open', 'under_review', 'resolved', 'closed') DEFAULT 'open',
  resolution ENUM('student_refund', 'landlord_release', 'partial_split'),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolvedAt TIMESTAMP
);
```

---

## Implementation Notes

1. **OTP Service**: Integrate with SMS provider (Termii, Twilio, etc.)
2. **Payment Gateway**: Implement Paystack/Flutterwave webhooks for payment confirmation
3. **Image Storage**: Use AWS S3 or Cloudinary for image uploads
4. **Notifications**: Implement email/SMS notifications for bookings, disputes
5. **Rate Limiting**: Use express-rate-limit middleware
6. **Input Validation**: Use class-validator for DTO validation
7. **Logging**: Implement comprehensive logging (Winston, Pino)
8. **Testing**: Write unit and integration tests for all endpoints
9. **Documentation**: Keep Swagger docs up-to-date
10. **Monitoring**: Set up error tracking (Sentry, Rollbar)

---

## Next Steps

1. Review and approve this specification
2. Implement authentication endpoints (Phases 1-2)
3. Implement lodge endpoints (Phase 3)
4. Implement booking & escrow endpoints (Phase 4)
5. Implement landlord endpoints (Phase 5)
6. Set up comprehensive testing
7. Deploy to staging for integration testing
