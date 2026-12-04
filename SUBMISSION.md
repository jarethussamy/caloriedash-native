# CalorieDash iOS — App Store submission pack (native build)

Status as of 2026-12-04: everything that can be built without Jaret's Apple
account is DONE. Remaining steps are account gates only Jaret can clear,
in the order listed at the bottom.

## What's ready

- Native app (Expo / React Native + Swift module): 6 screens — Today, Add,
  Scan, Diary, Track, More. TypeScript typechecks clean.
- Swift module (StoreKit 2 purchases + HealthKit read/write) written;
  compile proof is the GitHub Actions `ios-native.yml` workflow
  (macos-26, unsigned simulator build) — runs as soon as this project is
  in a GitHub repo.
- Food database refreshed 2026-12-04: 188 built-in foods + 523
  restaurant/packaged items, identical to the live web app (v128).
- Bundle ID `com.caloriedash.app`, version 1.0.0, iPhone only.
- App icon: `assets/icon-1024.png` (1024×1024, no alpha).
- Permission strings (camera, photos, mic, location, HealthKit) in app.json.
- Privacy manifest in app.json: tracking = false, 8 collected data types,
  UserDefaults reason CA92.1.
- Server side live: `apple-verify` + `apple-notify` Supabase functions.
  Notifications URL:
  https://gvkbxkxnvipqsbembktl.supabase.co/functions/v1/apple-notify
  Known v1 limitation: JWS payloads are decoded and claim-checked but not
  certificate-chain-verified (hardening step for later).
- Backend is the same Supabase project as web/Android; the app uses the
  live anon key (verified 2026-12-04).

## In-app purchase flow — audited 2026-12-04

Full chain verified in code: paywall (More tab) loads real App Store
prices via StoreKit 2 → purchase → JWS sent to the live `apple-verify`
function (contract matches: `{signedTransaction}` + user JWT) →
entitlement row → app refreshes Premium from the server. Restore
Purchases, Manage/Cancel link, and Privacy + EULA links are all on the
paywall (Guideline 3.1.2). Fixes applied during the audit:
- Buy/Restore now stop signed-out users first (Premium attaches to the
  signed-in account; otherwise Apple would charge with nowhere to
  grant it).
- Purchased transactions are finished in StoreManager after the JWS
  is captured (previously never finished in the purchase path).
- App startup now refreshes the entitlement and starts the
  transaction listener (renewals / other-device purchases re-verify
  automatically; apple-notify remains the server-side safety net).
- Paywall copy corrected to what iOS v1 Premium actually includes
  (AI photo scans + chain/packaged database) — it previously promised
  the Coach and games, which are web-only in v1.
The products themselves can only be sold once they exist in App Store
Connect (gate 4 below); a real purchase can first be exercised in
Apple's sandbox once a build exists.

## Known v1 scope (not blockers)

- No Leaderboard / Food Feed / maps UI in the native app (web-only for
  now) — this also means the age-rating social questions answer "No".
- Native Scan screen gates AI scans on Premium client-side; the web
  week-1 trial (3 free scans) is not wired into the native UI yet.
- Subscriptions are sold via StoreKit in this app (Apple's 15/30% cut
  applies on iOS; the Stripe-only decision was for Android/web).

## App Store Connect metadata (paste-ready)

- Name: CalorieDash
- Subtitle: AI Calorie & Food Tracker
- Primary category: Health & Fitness
- Privacy Policy URL: https://www.caloriedash.com/privacy.html
- Support URL: https://www.caloriedash.com
- Subscription products (create with the FIRST app version, in one
  submission, inside one subscription group "CalorieDash Premium"):
  - com.caloriedash.app.premium.monthly — $9.99/month
  - com.caloriedash.app.premium.annual — $39.99/year
- Paywall must show Terms (EULA) + Privacy links (in-app: More screen;
  also put the standard EULA link in the App Description field).

## Review notes (paste into App Review Information)

- Demo account: reviewer@caloriedash.com (password to be filled in ASC —
  retrieve or reset it first; the account must have Premium enabled:
  grant the entitlement row for this email before submitting).
- "CalorieDash is a native app. Premium is an auto-renewable
  subscription (monthly $9.99 / annual $39.99) that unlocks AI photo
  meal scanning, restaurant database search, and insights. A free tier
  with core food logging is fully usable without paying. HealthKit is
  used only to import workouts the user requests and to save daily
  nutrition totals. Location is used only while searching for nearby
  healthy places and is never stored."

## Age rating

Answer the questionnaire for THIS binary: no social networking features
(leaderboard/feed are web-only), no user-generated public content, no
unrestricted web access, no gambling, no mature content. Expected
outcome: 4+.

## Screenshots still needed (after the app builds)

iPhone 6.9" (or 6.7") set: Today, Add/search, Scan result, Diary,
Track, More/Premium. Can be captured from the simulator build produced
by the compile-check workflow, or from a TestFlight build on a device.

## Gates — Jaret only, in order

1. Enroll in the Apple Developer Program ($99/year) and decide
   PERSONAL vs ORGANIZATION first: personal shows "Jaret Hussamy" as
   the public seller name; organization needs a D-U-N-S number and
   hides the personal name. (Same privacy tradeoff as the Play plan.)
2. Create an empty GitHub repo `caloriedash-native` and select it for
   the Muse GitHub App → Muse pushes this project → the Actions
   workflow proves the Swift compiles on macos-26.
   (Alternative: an Expo account + `eas init` for EAS cloud builds.)
3. In App Store Connect: create the app record (bundle ID above),
   accept the Paid Apps Agreement, add banking + tax forms.
4. Create the subscription group + both products; submit them WITH
   the first app version in a single submission.
5. Fill the App Privacy form (mirror the privacy manifest above) and
   the age-rating questionnaire.
6. Grant reviewer@caloriedash.com Premium, set its password in the
   review notes, upload screenshots, submit.
