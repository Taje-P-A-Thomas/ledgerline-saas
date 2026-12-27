# Ledgerline

![CI](https://github.com/Taje-P-A-Thomas/ledgerline-saas/actions/workflows/ci.yml/badge.svg)

The back office for small businesses: a multi-tenant SaaS dashboard for invoices, customers, expenses and the team, with subscription plans and mock billing. Built for Caribbean small businesses.

This is a portfolio concept. Companies, people and figures are made up, and no real money moves: plan charges are recorded against demo cards only.

**Live web app:** https://ledgerline-saas.vercel.app

## Screenshots

### Web

![web-landing](docs/screenshots/web-landing.png)
![web-dashboard](docs/screenshots/web-dashboard.png)
![web-invoice](docs/screenshots/web-invoice.png)
![web-team](docs/screenshots/web-team.png)
![web-billing](docs/screenshots/web-billing.png)

### Phone

| ![phone-home](docs/screenshots/phone-home.png) | ![phone-invoice](docs/screenshots/phone-invoice.png) | ![phone-expenses](docs/screenshots/phone-expenses.png) | ![phone-team](docs/screenshots/phone-team.png) | ![phone-billing](docs/screenshots/phone-billing.png) | ![phone-switched](docs/screenshots/phone-switched.png) |
|---|---|---|---|---|---|

## What's in it

- **Design:** Crisp business style with even-width figures and a new ledger-chart logo. New app icon, splash screen and web icon to match (Dec 2026).
- **Motion:** screens slide in, lists and cards ease in one after another, and buttons spring under your finger. Screens show skeleton cards while data loads.
- **Accessibility:** every text colour meets WCAG AA contrast, every input, switch and photo has a label a screen reader can read, tap targets are at least 32 points, and no text is smaller than 11 points. Checked with axe-core during development.
| Folder | What it is |
|---|---|
| `web/` | Next.js 16 web app and the API that the phone app also uses |
| `mobile/` | Expo (React Native) app for Android and iOS |

## Features

- **Company sign-up:** create an account and a company in one step; you become its owner on the free Starter plan.
- **Several companies, one login:** switch between companies from the sidebar, or start a new one.
- **Team roles:** owner, admin, member and viewer, enforced on every API route.
  - Owner: everything, including the plan and the card.
  - Admin: invites and manages the team and all records, but not billing.
  - Member: creates invoices, customers and expenses.
  - Viewer: sees everything, changes nothing (for an accountant).
- **Subscription plans with mock billing:** Starter (free, 3 seats, 10 invoices a month), Growth (J$4,900, 10 seats, activity log, expense reports) and Scale (J$14,900, 50 seats). Seat and invoice limits are enforced, upgrades charge a demo card and appear in the billing history, and downgrades are blocked when the team is too big.
- **Dashboard:** money in, money out, what's owed, overdue invoices, a six-month chart and best customers.
- **Invoices:** create with line items, save as draft or send, mark paid, print. Overdue is worked out from the due date.
- **Customers and expenses:** with totals, categories and a 90-day breakdown.
- **Activity log:** who did what, on paid plans.

## Data kept separate per company

Every table that holds business data has a `company_id`. Each API route starts with `requireCtx()` in `web/src/lib/auth.ts`, which finds the caller's active company and role, and every query after that filters by that company. A record from another company is answered with "not found", including when its id is guessed. The API tests in `web/tests/api.test.mjs` sign in to a second company and check that it can't see the first company's customers or open its invoices.

## Demo accounts

The password for each is `demo1234`, or use the one-tap buttons on the sign-in page.

| Who | Email | Role |
|---|---|---|
| Alicia Brown | owner@ledgerline.demo | Owner of Blue Mahoe Coffee (Growth) and Mahoe Events (Starter) |
| Tasha Green | admin@ledgerline.demo | Admin at Blue Mahoe Coffee |
| Andre Lewis | member@ledgerline.demo | Member at Blue Mahoe Coffee |
| Grace Clarke | viewer@ledgerline.demo | Viewer (accountant) at Blue Mahoe Coffee |
| Kemar Reid | kemar@kingstonfixit.demo | Owner of Kingston Fix-It, a separate company |

## Stack

- **Web:** Next.js 16 (App Router, route handlers, proxy for CORS), React 19, TypeScript, Tailwind CSS 4, lucide icons
- **Database:** Postgres on Neon (`@neondatabase/serverless`). With no `DATABASE_URL`, an in-memory PGlite database is used so it runs with zero setup. The schema and sample data are created on first request.
- **Auth:** HMAC-signed session tokens (cookie on the web, Bearer token on the phone), scrypt password hashes
- **Mobile:** Expo SDK 58, Expo Router, React Native, SecureStore for the token

## Run it

```bash
cd web
npm ci
npm run dev          # http://localhost:3000, uses PGlite in memory
```

For a real database, set `DATABASE_URL` (Neon connection string) and `SESSION_SECRET` (any long random string). A deployed server turns sign-in off until `SESSION_SECRET` is set, rather than signing sessions with a known key.

```bash
cd mobile
npm ci
npx expo start       # extra.apiUrl in app.json points at the web app
```

Android APKs are built by GitHub Actions on every push that changes `mobile/` and attached to the `latest-apk` release.

## Try it on any phone

Anyone can use the web version on an iPhone or Android phone, with nothing to install: open https://ledgerline-saas.vercel.app in Safari or Chrome, then tap **Share > Add to Home Screen** (iPhone) or **Install app** (Android). It then opens full screen from its own icon, like an installed app.

On Android you can also install the real app: download it from https://taje-app-downloads.vercel.app, open the file and tap **Install**.

## Expo Go on your own phones, with no computer running

`.github/workflows/expo-go.yml` publishes the app to your Expo account on every push to `main`, for Android and iPhone. It needs one repository secret, `EXPO_TOKEN`, an access token made at expo.dev under **Account settings > Access tokens**. Until that secret exists, the workflow does nothing.

After a run, open its summary on the **Actions** tab and scan the code for your phone with Expo Go (Android) or the Camera app (iPhone). Expo Go has to be signed in to the same Expo account, because since May 2026 it only opens your own projects.

## On an iPhone

The app is built for iOS as well as Android (bundle id in `mobile/app.json`). There is no Mac needed for either route.

**1. Free, for trying it out: Expo Go**

1. Install **Expo Go** from the App Store on the iPhone.
2. On a computer with Node.js, on the same Wi-Fi as the phone:
   ```bash
   cd mobile
   npm ci
   npx expo start
   ```
3. On a physical iPhone, Expo Go only opens projects from the Expo account it is signed in to. So sign in to Expo Go with your Expo account, and run `npx expo login` with the same account on the computer before `npx expo start`.
4. Scan the QR code with the iPhone camera. The app opens in Expo Go and runs while the computer is on.

Expo Go is for the developer's own testing: it can't share the app with other people.

It talks to the live web app, so sign in with the same demo accounts.

**2. A real installable iPhone app: EAS Build**

This needs a free Expo account and an Apple Developer Program membership (US$99 a year). Expo's free plan includes 15 iOS builds a month, built in Expo's cloud.

```bash
cd mobile
npm install -g eas-cli
eas login
eas init
eas device:create        # register the iPhone for test installs
eas build -p ios --profile preview
```

`eas build` asks you to sign in to your Apple developer account and creates the certificates. When the build finishes, open its link on the iPhone to install. For TestFlight or the App Store, use `--profile production` and then `eas submit -p ios`.

## Checks
`npm test` runs the unit tests, `npm run lint` and `npm run format:check` run ESLint and Prettier, and `npm run typecheck` runs TypeScript.
In this repo each of `mobile/` and `web/` has its own copy of these scripts; run them inside that folder.
GitHub Actions runs all four on every push to main (the CI badge above).

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
