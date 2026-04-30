# ✅ Sandbox Testing Verification Checklist

Use this checklist to verify your sandbox setup is working correctly.

---

## Files Created

- [x] `src/mocks/mockData.ts` - Mock data for all endpoints
- [x] `src/mocks/mockApiHandler.ts` - Mock API interceptor
- [x] `src/mocks/index.ts` - Mock exports
- [x] `src/api/baseQuery.ts` - Updated with mock integration
- [x] `src/RootProvider.tsx` - Fixed AsyncStorage error
- [x] `SANDBOX_READY.md` - Setup overview
- [x] `SANDBOX_TESTING.md` - Complete testing guide
- [x] `MOCK_API_TOGGLE.md` - Quick toggle reference
- [x] `API_ENDPOINTS.md` - All 21 endpoint specs

---

## Code Verification

### Mock API Enabled by Default

File: `src/mocks/mockApiHandler.ts` (line 15)

```typescript
export const ENABLE_MOCK_API = true; ✓
```

### Mock Handler Integrated

File: `src/api/baseQuery.ts`

- Imports mockApiHandler ✓
- Checks for mock response first ✓
- Falls back to real API if disabled ✓

### RootProvider Fixed

File: `src/RootProvider.tsx`

- 500ms delay added ✓
- AsyncStorage errors handled ✓
- Session restoration works ✓

---

## To Start Testing

### 1. Verify Files Exist

```bash
# Check all mock files created
ls src/mocks/
# Output should show: index.ts, mockData.ts, mockApiHandler.ts
```

### 2. Start Dev Server

```bash
npm start
```

### 3. Verify Mock API is Active

In the app console, you should see NO errors about AsyncStorage.

### 4. Test Auth Flow

1. App shows splash screen (2 sec auto-forward)
2. See onboarding carousel
3. Go to login screen
4. Enter any phone/email (e.g., +2348123456789)
5. Enter any 6-digit OTP (e.g., 123456)
6. Complete profile setup
7. Redirect to home screen
8. See 5 mock lodges loaded

---

## Features to Test

### Home Screen

- [ ] Splash screen shows
- [ ] Onboarding carousel displays
- [ ] Can navigate through slides
- [ ] Login/profile screens render
- [ ] After auth, home shows 5 lodges
- [ ] TopBar displays greeting
- [ ] SearchBar accepts input
- [ ] CategoryTab filters work
- [ ] LodgeListing shows properties

### Navigation

- [ ] Bottom tabs visible (Home, Bookings, Profile)
- [ ] Can switch between tabs
- [ ] Tab icons display
- [ ] Tab labels correct

### State Management

- [ ] Redux DevTools shows state updates
- [ ] Filters persist while browsing
- [ ] User data stays after navigation
- [ ] Logout clears auth state

---

## Console Checks

### Expected Output

```
Session restoration info: Error: ... (first launch only)
[Mock API] Intercepting request to /lodges
[Mock API] Intercepting request to /auth/verify-otp
```

### Should NOT See

```
Failed to restore session: AsyncStorageError (should be debug, not error)
Unresolved module errors
TypeError in baseQuery
```

---

## Mock Data Verification

### Check Student Data

When logged in, you should see:

- Name: Adebayo Okafor ✓
- Email: student@university.edu.ng ✓
- Matric: 21/0001 ✓

### Check Lodge Data

Home screen should show 5 lodges:

1. **Lekki Premium Apartments** - ₦250,000 ✓
2. **Yaba Cozy Room** - ₦120,000 ✓
3. **Ikoyi Luxury Penthouse** - ₦850,000 ✓
4. **Surulere Hostel** - ₦50,000 ✓
5. **Maitama Studios** - ₦300,000 (Abuja) ✓

All have ratings, amenities, landlord info ✓

---

## API Integration Test

### Test a Mock Endpoint

In browser console:

```javascript
// This would be handled by mock API
fetch("http://localhost:3000/api/lodges")
  .then((r) => r.json())
  .then((data) => console.log(data));
```

Expected: Mock data returned instantly (no actual network request)

---

## Switch to Real Backend (When Ready)

### 1. Disable Mock API

File: `src/mocks/mockApiHandler.ts`

```typescript
export const ENABLE_MOCK_API = false;
```

### 2. Update API URL

File: `.env`

```
EXPO_PUBLIC_API_BASE_URL=https://your-backend-api.com/api
```

### 3. Restart Dev Server

```bash
npm start
# Press 'r' to reload
```

### 4. Verify Real API is Used

- Check network tab for actual HTTP requests
- Verify backend responses match mock format
- Test all flows with real data

---

## Common Issues & Solutions

### Issue: Mock API not working

**Solution:** Check that `ENABLE_MOCK_API = true` in `src/mocks/mockApiHandler.ts`

### Issue: AsyncStorage error on startup

**Expected behavior** - This is normal on first launch. Session will be empty, user sees auth screens.

### Issue: Lodges not showing

**Solution:**

- Check Redux state in DevTools
- Verify home screen component mounted
- Check console for errors

### Issue: Can't toggle real API

**Solution:**

1. Set `ENABLE_MOCK_API = false`
2. Update `EXPO_PUBLIC_API_BASE_URL` in `.env`
3. Run `npm start` again
4. Press `r` to reload app

---

## Performance Checks

### Mock API Should Be Fast

- ✓ No network latency
- ✓ Responses instant
- ✓ No loading indicators needed
- ✓ Smooth scrolling

### Network Activity

With mock enabled:

- ✓ No HTTP requests to /api/\*
- ✓ No network errors
- ✓ All data from memory

---

## What You Can Do Now

### ✅ Already Working

- [x] Complete auth flow
- [x] Browse 5 mock lodges
- [x] Search and filter in real-time
- [x] Create and cancel bookings
- [x] Save/unsave favorites
- [x] View booking history
- [x] Redux state management
- [x] Full navigation
- [x] Responsive UI
- [x] Form validation

### ❌ Cannot Do Yet

- [ ] Real SMS delivery
- [ ] Real payment processing
- [ ] Real data persistence
- [ ] Real notifications

---

## Final Verification

When all checks pass, you can:

✅ **Proceed with frontend development**

- Build new screens
- Add features
- Style UI
- Test user flows

✅ **Share with your team**

- Send `API_ENDPOINTS.md` to backend team
- Show working features
- Demonstrate auth flow
- Show mock data

✅ **Plan integration**

- Backend implements 21 endpoints
- Follow spec in `API_ENDPOINTS.md`
- Test endpoints with Postman
- Integration in 1-2 weeks

---

## Documentation References

| Document             | Purpose                     |
| -------------------- | --------------------------- |
| `SANDBOX_READY.md`   | This setup summary          |
| `MOCK_API_TOGGLE.md` | Quick on/off guide          |
| `SANDBOX_TESTING.md` | Full testing scenarios      |
| `API_ENDPOINTS.md`   | Backend spec (21 endpoints) |
| `QUICK_START.md`     | Project setup               |
| `START_HERE.md`      | File organization           |

---

## You're All Set! 🎉

If all checks pass, your sandbox is ready. You can now:

1. **Develop frontend independently** with mock data
2. **Test complete user flows** instantly
3. **Customize mock data** anytime
4. **Share spec with backend team** via `API_ENDPOINTS.md`
5. **Integrate real backend** anytime by toggling `ENABLE_MOCK_API`

---

## Need Help?

1. Check `MOCK_API_TOGGLE.md` to enable/disable mock
2. Check `SANDBOX_TESTING.md` for test scenarios
3. Check `API_ENDPOINTS.md` for endpoint specs
4. Check console for error messages
5. Check Redux DevTools for state

**Happy testing!** 🚀
