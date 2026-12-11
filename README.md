# Fix It San Antonio: Mobile

The Fix It app for iOS and Android: check your home against the owner's
checklist, see plans, request a fix with photos, follow the visit, and read the
crew's visit report (before/after photos, materials, notes). Members pay for
Essential in the app with Stripe. Crew use the same app in crew mode, and the
owner runs both businesses from admin mode. React Native CLI, same setup as the
Water Boy app.

## Stack
- **React Native 0.80** (CLI, New Architecture), TypeScript
- **Navigation:** React Navigation 7 (native stack + bottom tabs)
- **Auth:** Firebase Auth (email/password, Apple, Google), shared with xtm-construction.com
- **Data:** fixit-server only, through `src/lib/api.ts` (axios + ID token). No Firestore client.
- **Push:** Firebase Messaging token saved to the profile
- **Photos:** react-native-image-picker, uploaded straight to Storage with signed URLs (10 MB cap)
- **Billing:** `@stripe/stripe-react-native` PaymentSheet; Stripe's billing portal for card changes and canceling
- **Icons:** `@react-native-vector-icons/ionicons`; toasts: react-native-toast-message
- **Launch:** react-native-bootsplash + react-native-svg (animated logo)
- **Sign-in:** Firebase Auth email/password, Sign in with Apple (`@invertase/react-native-apple-authentication`), Google (`@react-native-google-signin/google-signin`)
- **Permissions:** react-native-permissions (location), Firebase Messaging (notifications)
- **Theme:** XTM tokens, light and dark (`src/theme`)

## Getting started
```bash
cp .env.example .env          # API_BASE_URL (fixit-server, with or without /v1)
npm install
npm run pods                  # iOS
npm run ios                   # or: npm run android
```
Firebase config files come from the **xtm-construction** project and are
gitignored: `ios/GoogleService-Info.plist` and
`android/app/google-services.json`. Both belong to the XTM Construction app
(bundle ID and package `com.xtmconstruction.bboycreative`). Fix It is a brand
inside that app, not a separate app, so never register a Fix It app in
Firebase. Copies live in `~/code/xtmcon/firebase`.

## Layout
```
src/config/        env (@env), firebase (auth + messaging only)
src/lib/           api (axios), auth (AuthProvider: guest mode, roles), storage, toast, haptics, format, eligibility
src/services/      account, catalog, requests, uploads, tech, billing, admin
src/providers/     AppProviders, ContentProvider (live content + bundled snapshot), toastConfig
src/navigation/    Root, Auth, Customer, Technician, Admin navigators + types
src/features/      auth, customer, technician, admin, shared (Account, ModeSwitcher, EditProfile, DeleteAccount)
src/components/ui/ Text, Screen, Button, Card, Input, Chip, Segmented, StatusPill, ListRow, PhotoPicker, PhotoStrip …
src/content/       fallback.json, the content snapshot used offline and on first launch
```

## Content on the fly
Checklist, threshold, plans, prices, phone, links and feature flags come from
`GET /v1/content` (Firestore `fixitContent/*`). The app fetches at launch and
when it returns to the foreground (at most every 5 minutes). The bundled
`src/content/fallback.json` covers first launch and no signal; refresh it from
the web project's snapshot before a release.

## Update prompts
Both numbers are set in the console (xtm-construction.com/dashboard › Plans +
content › Mobile app) and checked against this install's version
(`MARKETING_VERSION` on iOS, `versionName` on Android):

- Below `config.minAppVersion`: a full screen that only offers the store. Use
  it for breaking server changes, and only after both stores have the new
  version live.
- Below `config.latestAppVersion.ios` / `.android`: a small sheet, once per
  store version ("Not now" is remembered). Hidden if that store has no link.

`src/lib/appVersion.ts` holds the rules, `src/features/update/AppUpdate.tsx`
the screens. After each store release, enter the new number in the console.

## Modes
Everyone is a customer. Account › **Open the app as** lists the other modes
this account has, and the choice is remembered on the device:

- **Crew** for `users/{uid}.roles.isTechnician` (and admins, to test a job).
- **Admin** for accounts with the `admin` claim, the same claim
  xtm-construction.com's console uses. Account also shows an **Admin
  dashboard** card that opens it. Tabs: Today (what's waiting across both
  businesses, today's visits), Schedule (crew openings and booked visits by
  day), Fix It (requests and booking a visit; members from Stripe, each
  opening a member screen: contact, plan, home, requests, phones), XTM
  (quote requests and statuses; messages and replies), More (mode, admin log,
  links to the web console, sign out).

Roles are granted in the web console (Team + roles). If the server refuses an
admin call, the app re-reads the account and drops out of admin mode, and a
revoked session signs out.

## Membership and Stripe
Plans › **Join Essential** asks fixit-server to start the subscription, then
opens Stripe's PaymentSheet with the server's publishable key and the first
invoice's client secret. The app waits for Stripe's webhook to mark the member
active before saying so. Account › Membership opens Stripe's billing portal
for the card, receipts and canceling. Prices come from Stripe through the
server; the app never sets one.

Already wired in the native projects: the `fixitsa` URL scheme (Info.plist
URL types, and an intent filter on `MainActivity`) so 3-D Secure and bank
redirects come back to the app and on to Stripe, and a
`Theme.MaterialComponents` app theme on Android, which PaymentSheet needs.

`@stripe/stripe-react-native` is pinned to `^0.85.1`, the last line that
supports React Native 0.80.

## Xcode 27
- Apps built with the iOS 27 SDK must use the scene life cycle or they don't
  launch. `AppDelegate.swift` sets up Firebase and React Native once;
  `SceneDelegate` (same file) creates the window and starts React Native, and
  Info.plist names it under `UIApplicationSceneManifest`.
- Xcode 27 replaced Simulator.app with Device Hub. `@react-native-community/cli`
  20.2.0 opens Device Hub; 19.x fails with "Simulator.app does not exist".
- Xcode 27 rejects pod targets below iOS 15; the Podfile lifts them to 15.1.
- Pods build as dynamic frameworks. Stripe's iOS SDK now comes only through
  Swift Package Manager, and `pod install` stops unless the Stripe pod is a
  dynamic framework. React Native Firebase stays static
  (`$RNFirebaseAsStaticFramework`), like the Firebase pods, so Firebase is
  linked once.
- Xcode 26.4 and later reject fmt 11.0.2's consteval format strings. The
  Podfile turns consteval off in fmt's header for Apple clang on every
  `pod install`. Always install pods with `npm run pods`, which uses the
  project's own CocoaPods through Bundler.
- Google Sign-In 9 needs GTMSessionFetcher 3.x, while Firebase Auth 11
  accepts 3.4 up to 4.x, so the lock holds GTMSessionFetcher at 3.x. If
  `pod install` says it can't find compatible versions for
  `GTMSessionFetcher/Core`, run `bundle exec pod update GTMSessionFetcher`
  in `ios`.
- `npm run ios` always builds to the iPhone 18 Pro simulator and
  `npm run ios:duo` to the iPhone Duo, so the CLI never picks one for you.

## iPhone Duo
- Layout follows the window size (`useLayout` in `src/lib/layout.ts`), never
  the device or orientation. Wide means at least 600 pt across and 500 pt
  tall: the open Duo (669 pt upright, 951 pt sideways), iPads, unfolded
  Android foldables. The closed Duo, phones in landscape and narrow Split
  View panes stay compact.
- On a wide window the tabs become a rail down the left side and screen
  content sits in a centred 640 pt column. The navigators stay the same, so
  folding or unfolding keeps every screen and anything half typed.
- `Screen` clears the left and right safe areas, each by its own inset,
  because the Duo can put system bars down one side. A full-bleed screen
  (`fullBleed`) clears them itself, as the Home hero does.
- Avoid `Dimensions.get` at module scope, `Platform.isPad`,
  `Math.max(insets.left, insets.right)` and orientation locks. The open
  display ignores locks.
- Test in Device Hub's iPhone Duo simulator: closed, open, sideways, and
  Split View on each side.
- Known gap: react-native-screens fixed screens sliding under an opaque stack
  header on the Duo in 4.30, which needs React Native 0.84 or later. This app
  is on 0.80, so check the stack screens (Request a fix, Visit, Your details)
  on the open Duo.

## Launch and onboarding
- **Launch screen:** react-native-bootsplash shows the XTM logo, faint, on
  ink (`#0e1115`). `SplashOverlay` puts an identical copy on top, hides the
  native one, then writes X, T and M over it stroke by stroke and brings up
  "CONSTRUCTION LLC". It holds the logo until sign-in state is known, then
  fades out. Tap to skip once the app is ready. Reduce Motion shows it whole.
- The letters are vector outlines traced from `xtmcon-web/src/assets/logo/logo.png`
  (`src/components/splash/logoPaths.ts`). To change the launch logo, rerun:
  `npx react-native-bootsplash generate assets/bootsplash-src/logo-ghost.png --platforms=android,ios --background=0e1115 --logo-width=176 --assets-output=assets/bootsplash`.
  176 pt keeps it inside Android 12's round splash mask.
- **Onboarding** runs once per install, before anything else: what the app
  is for, then notifications, then location, each with the reason before the
  system prompt and a "Not now". The flag is `fixit.onboarded` in
  AsyncStorage. The push token is saved only after permission is granted
  (here or by switching Push on in Account); `usePushToken` never prompts.
- Location is asked with `react-native-permissions` (iOS handler set in the
  Podfile's `setup_permissions`; rerun `npm run pods` after changing it).

## Logo and app icon
- One traced outline of the XTM letters (`src/components/brand/logoPaths.ts`)
  drives the in-app logo, the app icons and the splash, so all three match.
- `XtmLogo` draws the letters at any size and color; `BrandLockup` is the
  "XTM | HOME PLAN" header on Welcome, Home and onboarding.
- `npm run icons` writes the iOS icon (light, dark and tinted), the Android
  adaptive icon (vector foreground, monochrome layer for themed icons), the
  Android 7 PNGs, and store icons and logo SVGs in `assets/brand`. The
  current icon is the ink style; `npm run icons -- --style=steel` or
  `--style=level` switches it.

## Devices and permissions
- After sign-in the app reports the phone and its permission answers to
  `PUT /v1/me/devices/:deviceId`, which fixit-server saves to
  `users/{uid}.devices.{deviceId}` (fields in `../DATA_MODEL.md`). It sends
  again when the app returns to the foreground with something changed (or
  every 6 hours, to keep `lastSeenAt` current) and right after a permission
  prompt or "Not now" (`useDeviceSync`). Onboarding answers given before
  signing in go up with the first report.
- Device details come from react-native-device-info; the device id is iOS's
  identifierForVendor or Android's ANDROID_ID, never an advertising id.
- Store privacy answers: App Store Connect › App Privacy, declare "Device ID"
  (linked to the user, app functionality, no tracking), matching
  `PrivacyInfo.xcprivacy`; Play Console › Data safety, "Device or other IDs"
  for app functionality.

## Tab bar and loading
- `AppTabBar` draws every tab bar. iPhone: a floating capsule with a bubble
  behind the current tab. Android: the flat bar. Both shrink while you scroll
  down and return when you scroll up or reach the top. Wide windows keep the
  left rail, so folding the Duo still keeps every screen.
- Screens report scrolling through `TabBarScrollProvider` (wrapped around
  each Tab.Navigator). `Screen scroll` does it for you; a FlatList in a tab
  spreads `useTabBarScroll().scrollProps` and adds its `inset` to the bottom
  padding, and its `Screen` takes `clearTabBar={false}`.
- Screens that wait on the server show a skeleton in the shape of what's
  coming (`src/components/ui/Skeleton.tsx`): list, rows, detail, dashboard,
  schedule, thread. Home, Plans, Account and the forms render from bundled
  content and the loaded profile, so they never wait.

## Sign in with Apple and Google
- iPhone offers Apple and Google; Android offers Google only. Both sit under
  the email form on Sign in and Create account.
- If Apple or Google returns an email that already has a password account
  (from xtm-construction.com), the credential is held, Sign in explains it
  and fills in the email, and the Apple or Google sign-in is linked as soon
  as the password sign-in succeeds.
- Setup outside the code:
  - Firebase console › Authentication: turn on the Apple and Google providers
    for xtm-construction.
  - Apple: Sign in with Apple capability on `com.xtmconstruction.bboycreative`
    (the entitlement is in `FixIt.entitlements`; Xcode adds the capability
    with automatic signing).
  - Android: add the debug and release SHA-1 fingerprints to the Firebase
    Android app, then download `google-services.json` again. Without an
    Android OAuth client in that file, Google sign-in fails with
    DEVELOPER_ERROR.
  - Client IDs default to the xtm-construction ones in `src/config/env.ts`;
    `.env` can override them.
- Firebase treats Google as a trusted email provider: a Google sign-in on an
  email whose password account isn't verified replaces that password. Sites
  that create password accounts should send the verification email.

## Android
`android/app/google-services.json` comes from the Firebase console
(xtm-construction › XTM Construction Android app) and is
gitignored. The build stops without it.

`react-native-gesture-handler` is pinned at 2.29.1, the last release that
supports React Native 0.80. 2.33.1 and later fail to compile on Android
("'val' cannot be reassigned"). Keep native libraries pinned until the app
moves to a newer React Native.

## App Store notes
- Guests can check their home and see plans without an account (5.1.1(v)).
- Account deletion is in the app: Account › Delete account (5.1.1(v)).
- Photos need the camera and photo library usage strings in `Info.plist`.
- Essential is a real-world service, so it's paid with Stripe, not in-app
  purchase (guideline 3.1.3(e)).

## Appearance
Account › **Appearance** offers System, Light and Dark. Admin mode has it under
More, and guests see it under the sign-in buttons on the Account tab. System
follows the phone and is the default. The choice is saved on the device
(`fixit.appearance`) and applied with `Appearance.setColorScheme` in
`src/lib/appearance.ts`, so `useColors()`, `makeStyles`, the navigation theme
and native views (alerts, Stripe's payment sheet) all follow it. The splash
stays up until the saved choice is applied.

## Release builds
**Server.** Debug builds use `API_BASE_URL` from `.env`, else fixit-server on
this Mac. Release builds always use the live server, `LIVE_API` in
`src/config/env.ts`, so a localhost value in `.env` can't ship. Stripe's test or
live mode follows the keys set on Heroku: the app gets the publishable key and
the mode from the server, so going live is a Heroku change, not an app update.

**Versions.** iOS: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` (Xcode ›
FixIt target › General). Android: `versionName` and `versionCode` in
`android/app/build.gradle`. Both are 1.0.1, build 1. Raise the build number for
every upload. After a store release goes live, enter the version in the admin
(Mobile app) so the update prompts work.

**iOS**
1. `npm run pods`, then `npm run xcode`.
2. Scheme FixIt, destination Any iOS Device (arm64), Product › Archive.
3. Organizer › Distribute App › App Store Connect.

- Release builds sign with `FixItRelease.entitlements` (push set to
  production). Debug keeps `FixIt.entitlements` (development).
- Push in release builds needs the APNs auth key in Firebase › Project
  settings › Cloud Messaging › Apple app configuration.
- `ITSAppUsesNonExemptEncryption` is NO (the app only uses HTTPS), so uploads
  skip the export compliance question.
- `npm run ios:release` runs a Release build on the simulator, against the
  live server.

**Android**
1. Create the upload key once, in `android/app`:
   ```
   keytool -genkeypair -v -storetype PKCS12 -keystore xtm-home-plan-upload.keystore \
     -alias xtm-home-plan -keyalg RSA -keysize 2048 -validity 10000
   ```
   Keep the keystore and its passwords in your password manager. `*.keystore`
   is gitignored.
2. Copy `android/keystore.properties.example` to `android/keystore.properties`
   and fill in the passwords. Without that file, release builds fall back to
   debug signing, and Play rejects them.
3. `npm run aab` writes `android/app/build/outputs/bundle/release/app-release.aab`.
   Upload it in Play Console with Play App Signing on.
4. Google sign-in in release builds: add two SHA-1 fingerprints to Firebase ›
   Project settings › XTM Construction Android app, then download
   `google-services.json` again:
   - the upload key's: `keytool -list -v -keystore android/app/xtm-home-plan-upload.keystore -alias xtm-home-plan`
   - after the first upload, Play's app signing key: Play Console › App
     integrity › App signing.
   Without them, Google sign-in fails with DEVELOPER_ERROR in store builds.

- `npm run android:release` installs a release build on a phone or emulator.

## Scripts
`npm run ios`, `npm run ios:duo`, `npm run ios:release`, `npm run android`,
`npm run android:release`, `npm run pods`, `npm test`, `npm run typecheck`,
`npm run lint`, `npm run xcode`, `npm run apk`, `npm run aab`.
# fixit-mobile
