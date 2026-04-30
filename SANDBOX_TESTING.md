# Sandbox Testing Guide

## Overview

The frontend is configured with a **mock API layer** that allows you to develop and test features independently while the backend team builds the actual APIs. This guide explains how to use the sandbox and switch between mock and real APIs.

---

## 🎯 Quick Start

### Enable Mock API (Default)

Mock API is **enabled by default** in `src/mocks/mockApiHandler.ts`:

```typescript
export const ENABLE_MOCK_API = true; // ← Set to true for mock data
```

When enabled, all API calls return mock data instantly without network requests.

### Disable Mock API (Use Real Backend)

When your backend is ready, disable mock API:

```typescript
export const ENABLE_MOCK_API = false; // ← Set to false to use real API
```

---

## 📊 Available Mock Data

### Authentication

- **Login/OTP**: Creates mock tokens and student user
- **Profile Setup**: Updates student profile data
- **Logout**: Clears auth state

**Mock Student Data:**

```
Name: Adebayo Okafor
Phone: +2348123456789
Email: student@university.edu.ng
Matric: 21/0001
Department: Computer Science
School: University of Lagos
```

### Lodges (5 mock listings)

1. **Lekki Premium Apartments** - ₦250,000/month (2BR/2BA apartment)
2. **Yaba Cozy Room** - ₦120,000/month (1BR/1BA room)
3. **Ikoyi Luxury Penthouse** - ₦850,000/month (4BR/3BA premium)
4. **Surulere Hostel** - ₦50,000/month (1BR/1BA hostel)
5. **Maitama Studios** - ₦300,000/month (studio, Abuja)

All include ratings, amenities, landlord info, and images.

### Bookings (2 mock bookings)

- Active bookings with different statuses
- Mock payment and inspection data
- Mock escrow transactions

### Other Endpoints

- Amenities list
- Save/unsave lodges
- Rate lodges
- Initialize/verify payments
- Submit inspections
- Initiate disputes

---

## 🔄 Testing Scenarios

### Scenario 1: Test Auth Flow

1. Ensure `ENABLE_MOCK_API = true`
2. On SplashScreen, you'll see the onboarding (not authenticated)
3. Go through: **Onboarding → Login → OTP → Profile Setup**
4. Login with any phone number, OTP is always valid
5. After profile setup, redirect to home screen
6. Home screen shows 5 mock lodges

### Scenario 2: Test Lodge Browsing

1. Ensure authenticated (complete profile setup)
2. Home screen automatically fetches 5 mock lodges
3. Try searching, filtering by category (instant results)
4. Click lodges to view details (from mock data)
5. Save/unsave lodges (mock API responds instantly)

### Scenario 3: Test Booking Flow

1. From home, create a booking
2. Mock API creates instant booking confirmation
3. View bookings in bookings tab (shows 2 mock bookings)
4. Cancel booking (instant confirmation)
5. View payment status (mock escrow data)

### Scenario 4: Test with Real Backend

1. Update `ENABLE_MOCK_API = false`
2. Set correct `EXPO_PUBLIC_API_BASE_URL` in `.env`
3. All requests now go to real backend
4. If backend is down, requests will fail (real error messages)

---

## 🛠️ How to Customize Mock Data

### Add More Lodges

Edit `src/mocks/mockData.ts`:

```typescript
export const MOCK_LODGES: Lodge[] = [
  // Existing lodges...
  {
    id: "lodge_006",
    title: "Your New Lodge",
    price: 400000,
    // ... other fields
  },
];
```

### Add More Bookings

Edit `src/mocks/mockData.ts`:

```typescript
export const MOCK_BOOKINGS: Booking[] = [
  // Existing bookings...
  {
    id: "booking_003",
    status: "completed",
    // ... other fields
  },
];
```

### Modify Mock Student

Edit `src/mocks/mockData.ts`:

```typescript
export const MOCK_STUDENT: Student = {
  fullName: "Your Name",
  email: "your.email@university.edu.ng",
  // ... other fields
};
```

### Add New Mock Endpoint

Edit `src/mocks/mockApiHandler.ts`:

```typescript
// Add this in mockApiHandler function:
if (url.includes("/your-endpoint") && method === "POST") {
  return {
    status: 200,
    ok: true,
    body: {
      success: true,
      message: "Your message",
      data: {
        /* mock data */
      },
    },
  };
}
```

---

## 📱 Environment Configuration

### Development (Mock API)

```env
# .env
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000/api
# Mock API will intercept requests, actual URL doesn't matter
```

### Production (Real Backend)

```env
# .env
EXPO_PUBLIC_API_BASE_URL=https://api.kampus.app/api
```

Then set `ENABLE_MOCK_API = false` in `src/mocks/mockApiHandler.ts`

---

## ✅ Testing Checklist

Use this checklist to systematically test your app:

### Auth Flow ✓

- [ ] Splash screen shows (2s delay)
- [ ] Onboarding carousel works
- [ ] Login validates phone/email
- [ ] OTP screen accepts 6 digits
- [ ] Profile setup accepts form input
- [ ] After signup, redirects to home

### Home Screen ✓

- [ ] Displays 5 mock lodges
- [ ] TopBar shows user greeting
- [ ] SearchBar filters lodges in real-time
- [ ] CategoryTab changes category (instant)
- [ ] LodgeListing shows all lodges

### Navigation ✓

- [ ] Bottom tabs work (Home, Bookings, Profile)
- [ ] Can navigate between tabs
- [ ] Pull-to-refresh works

### Data Display ✓

- [ ] Lodge images load
- [ ] Ratings display correctly
- [ ] Prices format correctly (₦ currency)
- [ ] Amenities show with icons

### State Management ✓

- [ ] Redux state updates correctly
- [ ] Filters persist while browsing
- [ ] User data persists (reload app)
- [ ] Logout clears auth state

---

## 🚨 Common Issues

### "Unable to resolve module @/..."

- Check tsconfig.json path aliases
- Ensure all imports use `@/` prefix
- Files must be in `src/` directory

### Mock API not responding

- Check `ENABLE_MOCK_API = true` in mockApiHandler.ts
- Clear Metro bundler cache: `npm start -- --clear`
- Check browser console for errors

### AsyncStorage "Native module is null"

- Expected on first app launch
- RootProvider now has 500ms delay
- Session restores on subsequent launches

### Real API failing after toggling mock

- Set `ENABLE_MOCK_API = false`
- Verify backend is running
- Check `EXPO_PUBLIC_API_BASE_URL` is correct
- Check network in browser DevTools

---

## 🔗 Integration Checklist (When Backend Ready)

When your NestJS backend is ready:

1. [ ] Build all endpoints from [API_ENDPOINTS.md](./API_ENDPOINTS.md)
2. [ ] Ensure response format matches [API_ENDPOINTS.md](./API_ENDPOINTS.md)
3. [ ] Test auth flow (login, OTP, refresh tokens)
4. [ ] Test pagination in lodge list
5. [ ] Set `ENABLE_MOCK_API = false`
6. [ ] Update `EXPO_PUBLIC_API_BASE_URL` in `.env`
7. [ ] Test all flows with real backend
8. [ ] Delete or archive `src/mocks/` folder (optional)

---

## 📚 API Endpoints Covered

| Endpoint                 | Method | Status    |
| ------------------------ | ------ | --------- |
| `/auth/send-otp`         | POST   | ✅ Mocked |
| `/auth/verify-otp`       | POST   | ✅ Mocked |
| `/auth/complete-profile` | POST   | ✅ Mocked |
| `/auth/me`               | GET    | ✅ Mocked |
| `/auth/logout`           | POST   | ✅ Mocked |
| `/lodges`                | GET    | ✅ Mocked |
| `/lodges/:id`            | GET    | ✅ Mocked |
| `/amenities`             | GET    | ✅ Mocked |
| `/lodges/:id/save`       | POST   | ✅ Mocked |
| `/lodges/:id/unsave`     | POST   | ✅ Mocked |
| `/lodges/:id/rate`       | POST   | ✅ Mocked |
| `/bookings`              | GET    | ✅ Mocked |
| `/bookings`              | POST   | ✅ Mocked |
| `/bookings/:id`          | GET    | ✅ Mocked |
| `/bookings/:id/cancel`   | POST   | ✅ Mocked |
| `/payments/initialize`   | POST   | ✅ Mocked |
| `/payments/verify`       | POST   | ✅ Mocked |
| `/inspections/submit`    | POST   | ✅ Mocked |
| `/disputes`              | POST   | ✅ Mocked |
| `/disputes`              | GET    | ✅ Mocked |

---

## 🎓 What You Can Test Now

✅ **Frontend only:**

- UI component rendering
- Navigation flows
- Form validation
- State management
- Search and filtering
- Redux DevTools

✅ **Full feature flows:**

- Authentication (signup/login)
- Browse lodges
- Create bookings
- Save/unsave favorites
- View booking history

❌ **Cannot test yet:**

- Real payment processing (Paystack/Flutterwave)
- Real SMS OTP delivery
- Real user verification
- Real property inspections

---

## 💡 Tips

1. **Redux DevTools**: Use browser extension to debug state changes
2. **React DevTools**: Inspect components and props
3. **Network Tab**: See mock responses don't make HTTP requests
4. **Console**: Check for errors/warnings
5. **Mock Data**: Edit mockData.ts to test different scenarios

---

## Questions?

Refer to:

- [QUICK_START.md](./QUICK_START.md) - Setup instructions
- [SETUP_COMPLETE.md](./SETUP_COMPLETE.md) - Architecture overview
- [START_HERE.md](./START_HERE.md) - Project structure
