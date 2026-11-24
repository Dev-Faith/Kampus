# Expo SDK 58

The mobile app uses Expo 58, React Native 0.88.1, React 19.3, and the Expo-compatible native module versions recorded in `package-lock.json`.

## Run without building an APK

Use Expo Go 58 on the Android emulator or phone:

```powershell
npm ci
npm run start:go -- --clear
```

Press `a` in the Expo terminal to open Android. If port 8081 is occupied, add `--port 8082`. For a USB/emulator localhost connection, run `adb reverse tcp:8082 tcp:8082` and open `exp://127.0.0.1:8082` in Expo Go.

Adding `expo-dev-client` supports future development builds; `start:go` explicitly selects Expo Go so it does not require an installed development APK.

## Android emulator DNS troubleshooting

If Windows can reach the API but Android reports `UnknownHostException` or `unknown host`, restart the emulator with explicit DNS servers. The emulator reads the host's DNS configuration when it starts; changing networks can leave an existing emulator session unable to resolve names.

Close the running emulator first, then run this in PowerShell. This uses the existing AVD and preserves its installed apps and data; it skips loading a saved snapshot and does not build an APK.

```powershell
$kampusEmulator = "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe"
Start-Process -FilePath $kampusEmulator -WindowStyle Hidden -ArgumentList @(
  '-avd', 'Medium_Phone_API_36.1',
  '-dns-server', '1.1.1.1,8.8.8.8',
  '-no-snapshot-load', '-netdelay', 'none', '-netspeed', 'full'
)
```

Use your own AVD name if different (`& $kampusEmulator -list-avds`). After Android finishes starting, reconnect the Metro port:

```powershell
adb reverse tcp:8082 tcp:8082
adb shell ping -c 1 -W 2 kampus-backend.vercel.app
```

A resolved IP in the ping output confirms name resolution even if ICMP replies are blocked. Also check that the app loads data over HTTPS. Start Metro on port 8082 using the instructions above, or substitute its actual port. The DNS override applies to this emulator launch; use the same command on later launches if the default resolver still fails. Do not hard-code a Vercel IP in the app or disable HTTPS.

On this AVD, shell lookups recovered first, but Expo Go still reported `UnknownHostException` while Android's automatic Private DNS was active. Turning Private DNS off **on the emulator only**, then reopening Expo Go, restored the app's HTTPS requests:

```powershell
adb -s emulator-5554 shell settings put global private_dns_mode off
```

This setting persists in the AVD. To restore its previous default later, use `adb -s emulator-5554 shell settings delete global private_dns_mode`. Windows DNS and the app's HTTPS configuration were not changed.

Verified on 16 November 2026: the emulator resolved the API and website domains, Expo Go restored the existing student session, token refresh succeeded, and the live `/notifications` request succeeded. No APK was built or installed.

Reference: [Android emulator DNS configuration](https://developer.android.com/studio/run/emulator-networking-dns).

## Changes

- Aligned Expo, React Native, React, Router, Reanimated, Gesture Handler, notifications and other native packages with SDK 58.
- Removed `@types/react-native`, obsolete architecture/edge-to-edge app settings, the old Gradle patch script, and project-local EAS CLI. Use `npx eas-cli` when a build is requested later.
- Updated refs, icon color types, optional list components, and form submit callbacks for the new React Native types.
- Migrated the shared custom tab bar to SDK 58's `emitter` and `navigateToTab(route.key)` props, with `BottomTabBarProps` typing. Student and landlord tabs share this implementation.
- Resolved lint errors in theme synchronization, property draft initialization, saved-unit state, and quoted JSX text. Property refetches no longer erase an open editing draft.
- Preserved Android application ID, version 1.0.2/build 3, release feed, and the existing update-notification feature.

## Notifications

The inbox shares its query/cache with the notification bells and refreshes while focused and on returning to the foreground. It has unread/category filters, date sections, light/dark styling, announcement details, and explicit loading, empty and retry states.

Booking, payment, inspection and dispute notifications open the relevant booking for the account role. Roommate notifications open the specific connection. General announcements open full details. Navigation does not wait for the read receipt; failed read requests do not falsely reduce the unread count. Landlord booking links fetch the exact authorized record, including records outside the first list page.

## Validation

Verified on 15 November 2026: Expo Doctor 20/20 checks passed, Expo dependency check passed, TypeScript passed, lint reported zero errors (46 warnings remain), all 24 booking/update/notification tests passed, and the notification fixture UI checks passed. Android JavaScript also bundled for Expo Go 58.

```powershell
npx expo install --check
npx tsc --noEmit
npm run lint
node --test scripts/app-updates.test.mjs scripts/notifications.test.mjs scripts/booking-state.test.mjs
```

The fixture UI check runs the mobile React Native UI in a headless browser and intercepts API requests; it does not create real bookings, notifications or accounts:

```powershell
$env:KAMPUS_UI_BASE_URL = 'http://127.0.0.1:8082'
node scripts/notifications-ui-check.cjs
```

Add `--tabs-only` to focus on switching every student/landlord tab, re-selecting a tab and long-pressing it. This also checks the selected-tab accessibility state and watches for runtime exceptions.

It covers student/landlord booking links, roommate links, announcements, failed and successful read receipts, cached data on refresh failure, and light/dark/narrow layouts. Screenshots are saved under `%TEMP%\kampus-notifications-check`.

## Build status

No new APK has been produced or installed. APK building was stopped at the user's request. The earlier native build did not finish because dependency downloads failed. Do not treat Expo Go testing as release-build validation.

The old generated Android project and configuration were backed up at `%TEMP%\kampus-before-sdk58` before regenerating Android. Generated native folders remain gitignored. A future standalone build must use the existing signing credentials so installed users can upgrade without uninstalling.

Background Android update notifications and installation/download behavior require a standalone app; Expo Go deliberately skips that feature. iOS native builds also remain unverified. Native checks were affected by intermittent network failures and one Expo Go hang that required restarting Expo Go; a full standalone-device regression is still required before publishing a release.
