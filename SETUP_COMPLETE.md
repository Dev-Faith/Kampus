# Redux & RTK Query Setup - Phase 1 Complete ✅

This document outlines the infrastructure setup for the Kampus Student Lodge Booking App.

## What Has Been Implemented

### 1. **Redux Store Architecture**

- **Redux Toolkit** with slices for:
  - `authSlice`: Authentication state (user, tokens, loading, errors)
  - `filtersSlice`: Lodge filters (price range, categories, amenities)
  - `bookingsSlice`: Booking state management
  - `uiSlice`: Global UI state (modals, toasts, loading)
- **Typed hooks** (`useAppDispatch`, `useAppSelector`) for type-safe Redux usage

### 2. **RTK Query API Integration**

Three main API slices for automatic caching and data fetching:

#### `authApi`

- `useLoginMutation` - Phone/email + password login
- `useSendOTPMutation` - Send OTP to phone
- `useVerifyOTPMutation` - Verify OTP and authenticate
- `useCompleteProfileMutation` - Complete student profile
- `useGetCurrentUserQuery` - Fetch current user data
- `useLogoutMutation` - Logout and clear session
- `useRefreshTokenMutation` - Refresh access token
- `useValidateTokenQuery` - Token validation

#### `lodgesApi`

- `useGetLodgesQuery` - Paginated lodge list with filters
- `useSearchLodgesQuery` - Search lodges
- `useGetLodgeByIdQuery` - Single lodge details
- `useGetAmenitiesQuery` - All amenities list
- `useSaveLodgeMutation` / `useUnsaveLodgeMutation` - Save/unsave lodges
- `useGetSavedLodgesQuery` - User's saved lodges
- `useRateLodgeMutation` - Rate a property

#### `bookingsApi`

- `useCreateBookingMutation` - Create new booking
- `useGetBookingsQuery` - List user's bookings
- `useGetBookingByIdQuery` - Single booking details
- `useCancelBookingMutation` - Cancel booking
- `useGetEscrowTransactionQuery` - Escrow status
- `useInitializePaymentMutation` - Start payment
- `useVerifyPaymentMutation` - Verify payment
- `useSubmitInspectionMutation` - Submit inspection proof
- `useInitiateDisputeMutation` - File dispute
- `useGetDisputesQuery` / `useGetDisputeByIdQuery` - Dispute management

### 3. **Authentication & Token Management**

- **Base Query with Auto-Retry**: `baseQueryWithReauth` handles 401s automatically
- **JWT Token Refresh**: Interceptor refreshes expired tokens without user action
- **Secure Storage**: AsyncStorage for token persistence
- **Auth Service**: Methods for login, logout, OTP verification, profile completion

### 4. **Type Safety**

Complete TypeScript definitions for:

- Authentication (Student, LoginRequest, LoginResponse, OTPResponse)
- Lodges (Lodge, Amenity, Landlord, LodgeFilter)
- Bookings (Booking, EscrowTransaction, Dispute, PaymentInitRequest)
- API (ApiError, ApiResponse, PaginatedResponse)

### 5. **Utility Functions**

- **Validators**: Email, phone, password, OTP, matric number validation
- **Formatters**: Currency, date/time, phone number, distance, countdown
- **Constants**: Amenities, categories, OTP settings, storage keys, API status codes

### 6. **Services Layer**

- **ApiClient**: Axios instance with interceptors
- **StorageService**: AsyncStorage wrapper for tokens and data
- **AuthService**: Authentication business logic

### 7. **UI Components (Auth Screens)**

- **SplashScreen**: Branded launch screen with auto-navigation
- **OnboardingScreen**: 3-slide carousel with value propositions
- **LoginScreen**: Phone/email + password or passwordless (OTP) login
- **OTPVerificationScreen**: 6-digit OTP input with countdown timer
- **ProfileSetupScreen**: Student info collection (name, matric, department, photo)

### 8. **Redux Provider Integration**

- **RootProvider**: Wraps app with Redux Provider and Toast notifications
- **App Layout**: Updated to use RootProvider for global state access

---

## File Structure

```
src/
├── api/                           # RTK Query endpoints
│   ├── baseQuery.ts               # Base query with auth interceptor
│   ├── auth.api.ts                # Authentication endpoints
│   ├── lodges.api.ts              # Lodge discovery endpoints
│   ├── bookings.api.ts            # Booking/escrow endpoints
│   └── index.ts                   # Exports

├── services/                      # Business logic layer
│   ├── api-client.ts              # Axios instance
│   ├── auth.service.ts            # Auth methods
│   ├── storage.service.ts         # Storage operations
│   └── index.ts                   # Exports

├── store/                         # Redux state management
│   ├── slices/
│   │   ├── authSlice.ts           # Auth state
│   │   ├── filtersSlice.ts        # Filters state
│   │   ├── bookingsSlice.ts       # Bookings state
│   │   └── uiSlice.ts             # UI state
│   ├── store.ts                   # Store configuration
│   ├── hooks.ts                   # Typed Redux hooks
│   └── index.ts (generated)       # Exports

├── types/                         # TypeScript definitions
│   ├── auth.types.ts              # Auth-related types
│   ├── lodge.types.ts             # Lodge-related types
│   ├── booking.types.ts           # Booking-related types
│   ├── api.types.ts               # General API types
│   └── index.ts                   # Central export

├── utils/                         # Utility functions
│   ├── constants.ts               # App-wide constants
│   ├── validators.ts              # Form validation helpers
│   ├── formatters.ts              # Data formatting functions
│   └── index.ts                   # Exports

├── screens/                       # Screen components
│   ├── auth/                      # Authentication screens
│   │   ├── SplashScreen.tsx
│   │   ├── OnboardingScreen.tsx
│   │   ├── LoginScreen.tsx
│   │   ├── OTPVerificationScreen.tsx
│   │   ├── ProfileSetupScreen.tsx
│   │   └── index.ts
│   └── app/                       # App screens (not yet implemented)
│       └── (home, bookings, settings, etc.)

├── RootProvider.tsx               # Redux + Toast provider wrapper

└── assets/                        # Static images, icons
    ├── images/
    ├── img/
    └── ...
```

---

## Configuration

### Environment Variables

Create `.env.local` from `.env.example`:

```bash
EXPO_PUBLIC_API_BASE_URL=http://your-api-domain.com/api
EXPO_PUBLIC_PAYMENT_GATEWAY=paystack  # or flutterwave
EXPO_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_xxx
EXPO_PUBLIC_APP_ENV=development
```

### TypeScript Path Aliases

Already configured in `tsconfig.json`:

```json
"paths": {
  "@/*": ["./src/*"]
}
```

---

## How to Use

### Accessing Redux State

```typescript
import { useAppSelector, useAppDispatch } from "@/store/hooks";

const MyComponent = () => {
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();

  // Use hooks and state
};
```

### Using RTK Query Hooks

```typescript
import { useGetLodgesQuery, useCreateBookingMutation } from "@/api";

const DiscoveryScreen = () => {
  const { data, isLoading } = useGetLodgesQuery({ page: 1 });
  const [createBooking] = useCreateBookingMutation();

  // Component logic
};
```

### Making API Calls

All API calls go through RTK Query hooks. Never call `apiClient` directly in components.

### Form Validation

```typescript
import { validateEmail, validatePhone } from "@/utils/validators";

const isValid = validateEmail(email);
```

### Data Formatting

```typescript
import { formatCurrency, formatDate } from "@/utils/formatters";

const price = formatCurrency(50000); // ₦50,000
```

---

## Next Steps (Phase 2-3)

### Immediate: Complete Auth Flow Setup

1. [ ] Test auth screens with mock API
2. [ ] Implement protected route wrapper (redirect to login if not authenticated)
3. [ ] Add auth state persistence on app launch
4. [ ] Test token refresh flow

### Phase 2: Lodge Discovery Screens

1. [ ] Implement Home Feed with RTK Query data
2. [ ] Create Filter Modal with amenity checkboxes
3. [ ] Implement Map View with lodge pins
4. [ ] Create Property Detail screen with image carousel

### Phase 3: Booking Flow

1. [ ] Implement Checkout Summary screen
2. [ ] Create Escrow Explainer screen
3. [ ] Integrate Payment Gateway (Paystack/Flutterwave)
4. [ ] Implement Inspection Code verification

### Phase 4: Bookings Management

1. [ ] My Bookings screen (active/past tabs)
2. [ ] Booking Detail view with countdown
3. [ ] Dispute Initiation screen
4. [ ] Settings & Profile screens

---

## Testing the Setup

### To verify the setup works:

1. **Check Redux DevTools** (if installed):

   ```
   See auth, filters, bookings, and ui slices in store
   ```

2. **Test Type Safety**:

   ```typescript
   // This should error if you mistype
   const user = useAppSelector((state) => state.auth.user);
   ```

3. **Test API Mocking** (use MSW or mock responses):
   ```typescript
   // RTK Query will auto-cache responses
   const { data: lodges } = useGetLodgesQuery({ page: 1 });
   ```

---

## API Endpoint Contract

The backend (NestJS) should implement these endpoints:

```
POST   /api/auth/login
POST   /api/auth/send-otp
POST   /api/auth/verify-otp
PUT    /api/auth/profile
GET    /api/auth/me
POST   /api/auth/logout
POST   /api/auth/refresh
GET    /api/auth/validate

GET    /api/lodges (with filters)
GET    /api/lodges/:id
GET    /api/lodges/search
GET    /api/amenities
POST   /api/lodges/:id/save
POST   /api/lodges/:id/unsave
GET    /api/lodges/saved
POST   /api/lodges/:id/rate

POST   /api/bookings
GET    /api/bookings (with status filter)
GET    /api/bookings/:id
POST   /api/bookings/:id/cancel
GET    /api/escrow/:id
POST   /api/payments/init
POST   /api/payments/verify
POST   /api/bookings/:id/submit-inspection
POST   /api/disputes
GET    /api/disputes
GET    /api/disputes/:id
```

See `src/api/` files for request/response shapes.

---

## Dependencies Added

- `@reduxjs/toolkit` - State management
- `react-redux` - Redux React bindings
- `react-hook-form` - Form management
- `axios` - HTTP client
- `@react-native-async-storage/async-storage` - Token storage
- `@gorhom/bottom-sheet` - Bottom sheet modals
- `react-native-toast-message` - Notifications
- `redux-logger` - Redux dev logging (optional)

---

## Notes

- **No MSW/Mock API yet**: You'll need to either:
  1. Use mock responses in RTK Query (development mode)
  2. Point to backend endpoints once ready
  3. Use Postman/API client to test endpoints

- **Authentication Flow**:
  1. User logs in with phone → OTP is sent
  2. User verifies OTP → tokens + user data returned
  3. If not fully setup, redirect to Profile Setup
  4. Profile saved → redirect to home /(app)
  5. On app restart, check for tokens in storage and restore session

- **Token Refresh**: Happens automatically via RTK Query interceptor. User never needs to handle it manually.

---

## Common Issues & Solutions

### Issue: Path alias `@/` not working

**Solution**: Ensure `tsconfig.json` has the correct paths and rebuild TypeScript

### Issue: Redux state not persisting between sessions

**Solution**: Call `StorageService.setAccessToken()` and `setUser()` on login

### Issue: RTK Query not caching

**Solution**: Ensure you're using the hook (e.g., `useGetLodgesQuery`) in a component, not calling the API directly

---

**Status**: ✅ Phase 1 Complete - Ready for Phase 2 (Home Feed & Discovery)
