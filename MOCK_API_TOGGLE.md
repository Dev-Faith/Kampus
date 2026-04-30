# 🚀 Quick Mock API Toggle Guide

## Enable/Disable Mock API in 30 Seconds

### Location

File: `src/mocks/mockApiHandler.ts`

### Step 1: Open the file

```
src/mocks/mockApiHandler.ts
```

### Step 2: Find this line (around line 15)

```typescript
export const ENABLE_MOCK_API = true; // ← This line controls everything
```

### Step 3: Toggle it

**For Mock Data (Frontend Development):**

```typescript
export const ENABLE_MOCK_API = true;
```

**For Real Backend:**

```typescript
export const ENABLE_MOCK_API = false;
```

### Step 4: Reload app

```bash
npm start
# Press 'r' in terminal to reload
```

---

## What Gets Mocked?

When `ENABLE_MOCK_API = true`:

✅ **All these return instant mock data:**

- Login/OTP authentication
- Lodge listings (5 mock properties)
- User profile
- Bookings (2 mock bookings)
- Payments
- Inspections
- Disputes
- Amenities

❌ **Nothing makes HTTP requests**

- No network calls
- No backend needed
- Lightning fast responses

---

## What's Included in Mock Data?

### Students

- 1 mock student with realistic profile

### Lodges

- 5 realistic Nigerian properties
- Multiple categories (apartment, room, premium, hostel)
- Realistic prices (₦50k - ₦850k/month)
- Multiple amenities per lodge
- Realistic landlord info

### Bookings

- 2 mock active bookings
- Different statuses (confirmed, pending)
- Mock payment/inspection data

---

## Real API Configuration

When you're ready to use the backend:

### 1. Set `ENABLE_MOCK_API = false` in `src/mocks/mockApiHandler.ts`

### 2. Update `.env` file:

```
EXPO_PUBLIC_API_BASE_URL=https://your-api-domain.com/api
```

### 3. Restart the dev server:

```bash
npm start
```

---

## Common Scenarios

### Scenario: I want to test the UI without backend

```typescript
ENABLE_MOCK_API = true ✓ (Already set by default)
```

→ App works perfectly with mock data

### Scenario: Backend team deployed their API

```typescript
ENABLE_MOCK_API = false;
// Update EXPO_PUBLIC_API_BASE_URL in .env
```

→ App now uses real backend

### Scenario: I want to test with real backend but keep mock as fallback

You'd need to modify `mockApiHandler.ts` to only mock some endpoints. For now, it's all-or-nothing.

---

## Testing Flows

All of these work with mock API:

- ✅ Complete auth flow (login → OTP → profile)
- ✅ Browse lodges with search/filter
- ✅ Create and cancel bookings
- ✅ Save/unsave lodges
- ✅ View booking history
- ✅ All navigation and UI

Cannot test with mock API:

- ❌ Real SMS delivery
- ❌ Real payment processing
- ❌ Real storage of data
- ❌ Real notifications

---

## Troubleshooting

**Q: Mock API not working?**
A: Ensure `ENABLE_MOCK_API = true` and restart dev server with `npm start`

**Q: Real API not working after setting to false?**
A: Check that `EXPO_PUBLIC_API_BASE_URL` is correct and backend is running

**Q: Want different mock data?**
A: Edit `src/mocks/mockData.ts` - change prices, names, lodges, etc.

---

## File References

- **Toggle mock**: `src/mocks/mockApiHandler.ts` (line ~15)
- **Mock data**: `src/mocks/mockData.ts`
- **API integration**: `src/api/baseQuery.ts`
- **Full guide**: `SANDBOX_TESTING.md`
- **Project setup**: `QUICK_START.md`
