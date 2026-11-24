# Explore design preview

Run the mobile project in Expo Go, then open **Explore → Try samples** from the student or guest Explore screen. The banner changes to **Preview · 4 sample homes**. Tap **Go live** to return to backend listings. Landlord accounts continue to use the landlord dashboard.

The preview includes a self-contained apartment, a one-bedroom flat, a single room with shared toilet facilities and no kitchen, and a two-bedroom flat. Names, prices, amenities and locations are illustrative. Photos come from existing project assets.

- Search, category, area, budget and sort controls work with the samples.
- Hearts change locally. Sample saves never call the backend.
- Tapping a sample opens a preview sheet, without a booking or payment action.
- The preview is available only in development builds. Live empty/error states do not substitute dummy listings.
- No database rows, real bookings or user accounts are created.

For an emulator connected to Metro on port 8081 (reuse the running server if there is one):

```powershell
npx expo start --go --localhost --port 8081 --max-workers 1
# In another terminal once Metro is ready:
adb reverse tcp:8081 tcp:8081
adb shell "am start -a android.intent.action.VIEW -d 'exp://127.0.0.1:8081/--/(tabs)?preview=sample' host.exp.exponent"
```

The browser-based mobile UI check intercepts API requests and uses a temporary profile. It mounts the mobile client in Expo's HTML template, independent of the development server's SSR cache. It does not test the separate Next.js website. Allow up to three minutes for the first cold client bundle:

```powershell
$env:KAMPUS_UI_BASE_URL = 'http://127.0.0.1:8081'
node scripts/explore-ui-check.cjs
```

Screenshots are written to `%TEMP%\kampus-explore-check`. No APK build is needed.
