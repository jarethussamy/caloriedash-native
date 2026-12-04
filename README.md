# CalorieDash — Native iOS Rebuild

A ground-up **native** rebuild of CalorieDash: real React Native UI
components and first-party **Swift** modules. No webview, no shell —
the only thing it shares with the web app is the backend (Supabase),
so accounts, Premium entitlements, leaderboard, check-ins and meetups
are the same data on every platform.

Built 2026-11-30. Stack research: `~/workspace/research_notes/caloriedash-native-rebuild-stack-20261130-0634/report.md`.

## Stack (researched, late Nov 2026)

| Area | Choice |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88.1 · React 19.3 · Hermes V1 · New Architecture |
| Navigation | Expo Router (file-based tabs) |
| State | Zustand + MMKV v4 (createMMKV) |
| Session | expo-secure-store (Keychain) — Supabase LargeSecureStore pattern |
| Food DB | Bundled JSON asset (441 items) generated from the web app by a Python pipeline; in-memory token search. Upgrade path: expo-sqlite + FTS5 if the DB outgrows memory |
| Purchases | **First-party Swift module** (StoreKit 2) → JWS → existing `apple-verify` Supabase function → entitlements. Facade (`PurchasesService`-style TS API in `modules/caloriedash-native/src`) allows swapping in expo-iap later without touching screens |
| HealthKit | **First-party Swift module**: write daily nutrition totals; **read workouts** for import (new — the web shell was write-only) |
| Camera/barcode | expo-camera (Apple Vision/AVFoundation barcode engines on iOS) |
| AI scan | Server-side via the existing `ai-scan` Supabase function (same as web; what MyFitnessPal/Lose It!/Cal AI do) |
| Backend | Unchanged: Supabase (Auth, PostgREST, Edge Functions on Node/Deno) |
| Builds | EAS Build/Submit (no Mac needed) + GitHub Actions macos-26 compile check |

## How the requested tools map

- **React** — React Native UI (real native views, not a webview).
- **Swift** — `modules/caloriedash-native/ios/`: StoreKit 2 manager,
  HealthKit manager (ported from the Capacitor shell + new workout
  reading), and the Expo Modules API bridge. Under SDK 56+, Swift
  talks to JSI directly.
- **Node.js** — the existing Supabase Edge Functions + all JS tooling.
- **Python** — `tools/extract_db.py` + `tools/build_foods_json.py`
  regenerate `assets/foods.json` from the web app (single source of
  truth — run `npm run build:foods` after any web food-DB change).
- **Hugging Face** — honestly: not in v1. The research found no
  validated on-device food model worth shipping; production trackers
  use server vision + database grounding, which is what CalorieDash
  already does. On-device runtimes (ExecuTorch/ONNX) and Apple's
  text-only Foundation Models are roadmap items, not photo-scan
  replacements.
- **Java** — none, by design: iOS has no Java, and the Android twin
  of this codebase is Kotlin-first (the same Expo module scaffold
  generates the Kotlin side; Play Billing + Health Connect are its
  twins of StoreKit/HealthKit).
- **C++** — no app-level C++ is needed; it exists under the hood
  (Hermes/JSI, Swift/C++ interop in Expo Modules).
- **GitHub** — `.github/workflows/ios-native.yml` (typecheck +
  unsigned macOS build check). **GitLab** — mirror the repo the same
  way as the other projects if a second remote is wanted.

## What's built

- 6 tabs: Today (ring, macros, streak, water quick-adds incl. the
  32 oz bottle, coffee & tea bar), Add (bundled DB search with the
  Premium restaurant shelf, portion editor, quick add), Scan
  (barcode → Open Food Facts; AI meal photo → results → log), Diary,
  Track (water/weight/MET exercise, HealthKit import + sync), More
  (account, Premium via Apple + restore, **in-app account deletion**
  with password re-entry — Guideline 5.1.1(v)).
- Privacy manifest in `app.json` (8 data types, no tracking,
  UserDefaults CA92.1) matching the App Privacy answers.
- Info.plist usage strings incl. the new HealthKit **read** string
  for workout import.

## Not yet built (v2 scope)

Insights/charts (Victory Native), Friends Leaderboard UI, Healthy
Spots + Meetups maps (react-native-maps), the two Premium games,
cloud sync of the log itself (user_data upsert), USDA live search,
push reminders. The backend tables/functions for all of these
already exist and are shared with the web app.

## Run / build

```bash
npm install
npm run typecheck        # passes clean (verified 2026-11-30)
npx expo prebuild        # generates ios/ (with the Swift module)
npx eas build -p ios --profile development   # needs Expo account
npx eas submit -p ios                        # needs Apple account
```

## Gates that are still Jaret's (unchanged by the rebuild)

1. Apple Developer enrollment ($99/yr) + personal-vs-organization
   decision — the seller name question.
2. Expo account (free tier: 15 iOS builds/mo, slow queue; Starter
   $19/mo) + `eas init` to fill `extra.eas.projectId`, then App
   Store Connect app record + Paid Apps agreement + the two
   subscription products (IDs already match: 
   `com.caloriedash.app.premium.monthly` / `.annual`).
3. A GitHub repo for this folder if Actions should run.

## Honest limits

- TypeScript typechecks clean and the pure data/logic layer is
  runtime-tested (search, scaling). The **Swift has not been
  compiled** — no Mac toolchain exists in the build sandbox; the
  GitHub Actions macos-26 job is the compile proof, and EAS is the
  real build. The Swift managers are ports of the Capacitor shell's
  structurally verified code, not new inventions.
- A native app removes the Guideline 4.2 web-wrapper risk; it does
  not remove App Review, the Paid Apps agreement, or the
  subscription-with-first-version submission rule.
