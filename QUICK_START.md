# Quick Start Guide - Kampus Student App

## What Was Built (Phase 1: Complete ✅)

### State Management & API Architecture

- **Redux Toolkit + RTK Query** for enterprise-grade state management and automatic API caching
- **JWT Authentication** with automatic token refresh via interceptors
- **Type-safe Redux hooks** for components
- **3 RTK Query API slices** covering all screens:
  - Auth (login, OTP, profile)
  - Lodges (discovery, search, amenities)
  - Bookings (create, manage, escrow, disputes)

### Infrastructure

- **Axios HTTP client** with interceptors for token injection
- **AsyncStorage** for secure token persistence
- **Services layer** decoupling API calls from components
- **Complete TypeScript types** for all API responses
- **Validation & formatting utilities** for common operations

### Authentication Screens (Ready to Use)

1. **SplashScreen** - Auto-navigation based on auth state
2. **OnboardingScreen** - 3-slide carousel with value props
3. **LoginScreen** - Phone/email + OTP or password login
4. **OTPVerificationScreen** - 6-digit code verification with countdown
5. **ProfileSetupScreen** - Student info completion (name, matric, department, photo)

### Global Setup

- Redux Provider wrapping entire app
- Toast notifications integrated
- Protected route wrapper for auth checking
- Environment configuration template

---

## How to Use This Setup

### 1. **For API Development**

All API endpoints go through RTK Query hooks. Never call `apiClient` directly:

```typescript
import { useGetLodgesQuery, useCreateBookingMutation } from '@/api/lodges.api';

export const HomeScreen = () => {
  // Automatic caching, refetch on focus
  const { data: lodges, isLoading } = useGetLodgesQuery({
    page: 1,
    pageSize: 20
  });

  return <FlatList data={lodges?.items} ... />;
};
```

### 2. **For State Management**

Redux is used for app-wide state (auth, filters, UI):

```typescript
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { setCategory, setPriceRange } from '@/store/slices/filtersSlice';

export const FilterModal = () => {
  const dispatch = useAppDispatch();
  const { category, priceMin, priceMax } = useAppSelector(state => state.filters);

  const handleCategoryChange = (cat: string) => {
    dispatch(setCategory(cat));
  };

  return (
    // Component with filter controls
  );
};
```

### 3. **For Forms**

Use React Hook Form for all forms:

```typescript
import { useForm, Controller } from 'react-hook-form';
import { validateEmail } from '@/utils/validators';

export const LoginForm = () => {
  const { control, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { email: '' }
  });

  const onSubmit = (data) => {
    // Handle form submission
  };

  return (
    <Controller
      control={control}
      name="email"
      rules={{ validate: (v) => validateEmail(v) || 'Invalid email' }}
      render={({ field: { onChange, value } }) => (
        <TextInput value={value} onChangeText={onChange} />
      )}
    />
  );
};
```

### 4. **For Formatting Data**

```typescript
import { formatCurrency, formatDate, formatDistance } from "@/utils/formatters";

// ₦50,000
const price = formatCurrency(50000);

// Apr 28, 2026
const date = formatDate("2026-04-28");

// 2.5km
const distance = formatDistance(2.5);
```

---

## Next Steps (What to Build)

### Phase 2: Discovery & Browsing (Next)

- [ ] Home Feed Screen - Show lodges from RTK Query
- [ ] Filter Modal - Price range + amenities selection
- [ ] Map View Screen - Interactive map with lodge pins
- [ ] Property Detail Screen - Full lodge information with image carousel
- [ ] Full-Screen Image Gallery - Swipeable images

### Phase 3: Booking & Escrow

- [ ] Checkout Summary - Rent + fees overview
- [ ] Escrow Explainer - Education on escrow process
- [ ] Payment Gateway Integration - Paystack or Flutterwave
- [ ] Payment Success - Show inspection code + countdown

### Phase 4: Bookings Management

- [ ] My Bookings - Active & past bookings with tabs
- [ ] Booking Detail - Countdown timer, landlord contact, location
- [ ] Inspection Approval - QR code scanner + code input
- [ ] Dispute Initiation - File dispute with photo evidence

### Phase 5: Settings & Polish

- [ ] Student Settings - Edit profile, contact support
- [ ] Saved Lodges - Liked properties list
- [ ] Error Boundaries - Global error handling
- [ ] Loading States - Skeleton loaders
- [ ] Toast Notifications - Success/error messages

---

## Testing with Backend

### Option 1: Mock Data (Fastest)

Use RTK Query mock mode during development:

```typescript
const mockLodges = [
  { id: '1', title: 'Cozy Room', rent: 50000, ... },
  { id: '2', title: 'Apartment', rent: 75000, ... },
];

// In your component, use mockLodges instead of API data
```

### Option 2: Mock Backend (Better)

Use MSW (Mock Service Worker) to intercept API calls:

```bash
npm install msw
```

Then define mock handlers for each endpoint.

### Option 3: Real Backend (NestJS)

1. Set `EXPO_PUBLIC_API_BASE_URL` in `.env.local`
2. Implement endpoints matching the API contract in `src/api/`
3. Test with real API calls

---

## Architecture Decisions

### Why Redux Toolkit + RTK Query?

- **Automatic caching** - No manual cache management
- **Less boilerplate** - Compared to plain Redux
- **Built-in DevTools** - Easy debugging
- **Token refresh** - Automatic via interceptors
- **Type-safe** - Full TypeScript support

### Why React Hook Form?

- **Minimal re-renders** - Better performance
- **Simple API** - Easy to learn
- **Great validation** - Built-in rules
- **Integrates with Redux** - Easy form state management

### Why JWT + Refresh Tokens?

- **Stateless auth** - Easier backend scaling
- **Mobile-friendly** - Tokens in headers
- **Secure rotation** - Refresh tokens for longer sessions
- **Standard practice** - Industry-wide adoption

---

## Folder Structure Reference

```
src/
├── api/              # RTK Query API definitions (auto-caching)
├── services/         # Business logic (auth, storage, HTTP)
├── store/            # Redux state management
│   └── slices/       # Individual state slices
├── types/            # TypeScript type definitions
├── utils/            # Helpers (validators, formatters)
├── screens/          # Screen components
│   ├── auth/         # Public screens (login, etc.)
│   └── app/          # Protected screens (discovery, etc.)
├── components/       # Reusable UI components (TopBar, etc.)
├── hooks/            # Custom hooks (useDebounce, etc.)
├── RootProvider.tsx  # Redux + Toast wrapper
└── ProtectedRoute.tsx# Auth-checking route wrapper
```

---

## Common Patterns

### Creating a New Screen with Data Fetching

```typescript
import React from 'react';
import { View, FlatList, ActivityIndicator } from 'react-native';
import { useGetLodgesQuery } from '@/api/lodges.api';
import { useAppSelector } from '@/store/hooks';

export const MyScreen = () => {
  // Get filters from Redux
  const filters = useAppSelector(state => state.filters);

  // Fetch data from RTK Query
  const { data, isLoading, error } = useGetLodgesQuery({
    page: 1,
    filters
  });

  if (isLoading) return <ActivityIndicator />;
  if (error) return <Text>Error loading data</Text>;

  return (
    <FlatList
      data={data?.items}
      renderItem={({ item }) => <LodgeCard lodge={item} />}
      keyExtractor={item => item.id}
    />
  );
};
```

### Creating a Mutation (Form Submission)

```typescript
import { useCreateBookingMutation } from '@/api/bookings.api';
import { useForm, Controller } from 'react-hook-form';
import Toast from 'react-native-toast-message';

export const BookingForm = () => {
  const { control, handleSubmit } = useForm();
  const [createBooking, { isLoading }] = useCreateBookingMutation();

  const onSubmit = async (data) => {
    try {
      const result = await createBooking(data).unwrap();
      Toast.show({ type: 'success', text1: 'Booking created!' });
      // Navigate to success screen
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Booking failed' });
    }
  };

  return (
    <TouchableOpacity onPress={handleSubmit(onSubmit)} disabled={isLoading}>
      <Text>{isLoading ? 'Creating...' : 'Create Booking'}</Text>
    </TouchableOpacity>
  );
};
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
# API Configuration
EXPO_PUBLIC_API_BASE_URL=http://your-backend.com/api

# Payment Gateway
EXPO_PUBLIC_PAYMENT_GATEWAY=paystack
EXPO_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_xxx

# Google Maps (if using Map View)
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here

# App Info
EXPO_PUBLIC_APP_ENV=development
EXPO_PUBLIC_APP_VERSION=1.0.0
```

---

## Debugging Tips

### Redux DevTools

```typescript
// Install Redux DevTools browser extension
// Automatically connected via Redux Toolkit
```

### RTK Query Cache Inspection

```typescript
// In any component:
const cache = useAppSelector((state) => state[lodgesApi.reducerPath]);
console.log("Cached lodges:", cache);
```

### API Errors

```typescript
const { error } = useGetLodgesQuery({});
console.log("Error:", error); // Shows full error with status code
```

### Token Debug

```typescript
import StorageService from "@/services/storage.service";

// Check stored token
const token = await StorageService.getAccessToken();
console.log("Token:", token);
```

---

## NestJS Backend Checklist

Before connecting the frontend, ensure your backend has:

- [ ] **POST /api/auth/login** - Returns { accessToken, refreshToken, user }
- [ ] **POST /api/auth/send-otp** - Sends OTP to phone
- [ ] **POST /api/auth/verify-otp** - Verifies OTP, returns tokens
- [ ] **PUT /api/auth/profile** - Updates student profile
- [ ] **GET /api/lodges** - Returns paginated lodges with filters
- [ ] **POST /api/bookings** - Creates booking, initializes escrow
- [ ] **POST /api/auth/refresh** - Refreshes access token
- [ ] All endpoints return proper error responses (with message field)
- [ ] All endpoints accept `Authorization: Bearer <token>` header
- [ ] CORS properly configured for your frontend domain

---

## Need Help?

- **Full Setup Documentation**: See `SETUP_COMPLETE.md`
- **API Contracts**: See `src/api/` files for request/response shapes
- **Type Definitions**: See `src/types/` for all interfaces
- **Validators**: See `src/utils/validators.ts` for validation functions
- **Constants**: See `src/utils/constants.ts` for amenities, categories, etc.

---

**Status**: Phase 1 ✅ Complete. Ready to start Phase 2 (Discovery Screens).

Build `HomeScreen` next → Use `useGetLodgesQuery` + Redux filters for full discovery UI.
