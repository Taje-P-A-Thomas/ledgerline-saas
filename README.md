# Ledgerline

![CI](https://github.com/Taje-P-A-Thomas/ledgerline-saas/actions/workflows/ci.yml/badge.svg)

The back office for small businesses: a multi-tenant SaaS dashboard for invoices, customers, expenses and the team, with subscription plans and mock billing. Built for Caribbean small businesses.

This is a portfolio concept. Designed and Developed by Tajé Pierre André Thomas. Companies, people and figures are made up, and no real money moves: plan charges are recorded against demo cards only.

**Live web app:** https://ledgerline-saas.vercel.app

## Screenshots

### Web

![The landing page with the live sample numbers](docs/screenshots/web-landing.jpg)
_The landing page with the live sample numbers._

![The owner's dashboard: money in and out, best customers and an overdue warning in amber](docs/screenshots/web-dashboard.jpg)
_The owner's dashboard: money in and out, best customers and an overdue warning in amber._

![An overdue invoice, ready to mark as paid or print](docs/screenshots/web-invoice.jpg)
_An overdue invoice, ready to mark as paid or print._

![The team, with roles and a waiting invite](docs/screenshots/web-team.jpg)
_The team, with roles and a waiting invite._

![Plan and billing: seats, plan cards, the demo card and billing history](docs/screenshots/web-billing.jpg)
_Plan and billing: seats, plan cards, the demo card and billing history._

![Your data: download everything as JSON, or invoices, customers and expenses as CSV](docs/screenshots/web-data-export.jpg)
_Your data: download everything as JSON, or invoices, customers and expenses as CSV._

![The read-only platform console (demo operator): tenants, revenue, plan charges and billing health](docs/screenshots/web-platform-console.jpg)
_The read-only platform console (demo operator): tenants, revenue, plan charges and billing health._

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
- **Subscription plans with mock billing:** Starter (free, 3 seats, 10 invoices a month), Growth (J$4,900, 10 seats, activity log, expense reports) and Scale (J$14,900, 50 seats). Seat and invoice limits are enforced, upgrades charge a demo card (or PayPal's test sandbox, see below) and appear in the billing history, and downgrades are blocked when the team is too big.
- **Dashboard:** money in, money out, what's owed, overdue invoices, a six-month chart and best customers.
- **Invoices:** create with line items, save as draft or send, mark paid, print. Overdue is worked out from the due date.
- **Customers and expenses:** with totals, categories and a 90-day breakdown.
- **Activity log:** who did what, on paid plans.
- **Team invites that complete:** an owner or admin invites someone by email with a role. They join by signing up with that email (no company needed), or, if they already have an account, accept or decline the invitation in the app (web banner, phone Account tab).
- **Platform console** (`/platform` on the web, Account > Platform console on the phone): Ledgerline's own read-only view across every tenant, with companies, paying tenants, monthly revenue from paid plans, revenue at risk, plan mix, six months of plan charges (demo card vs PayPal sandbox) and sign-ups, billing health (past due, renews within 7 days, no payment method, seats full, invoice limit hit) with filters, and the latest charges.
- **Your data:** download everything a company keeps as one JSON file, or invoices, customers or expenses as CSV (web: **Your data**; phone: Account > Your data shares a CSV). Every export is written to the activity log; password hashes and card numbers are never included, and CSV cells that start with `=`, `+`, `-` or `@` are defused so spreadsheets don't run them.
- **Sign-in protection:** 10 failed sign-ins per network address in 10 minutes, and 5 sign-ups per hour, then a pause. Counted in Postgres (only a hash of the address is kept), so every server instance shares the limit.

## Colour roles

Indigo (`#4F46E5`, white text 6.3:1) is the one colour for main buttons and the active page, so the next step is always the same colour. Green means done (paid, active, healthy), amber means something needs attention (overdue invoices, invites waiting, a loss this month, revenue at risk), blue means in progress (sent and waiting to be paid, renews soon), and red is kept for errors and destructive actions only. Grey helper text was raised from slate-400 to slate-500 so it meets WCAG AA (4.5:1). The palette itself is unchanged.

## Pay with PayPal (test sandbox)

Next to the demo cards, the company owner can pay for a **Growth** or **Scale** upgrade with **PayPal's sandbox**. It is a test: no real money moves, and every PayPal screen in the app says so.

- **Web:** on **Plan and billing**, pick a paid plan; the confirm window has **Or pay with PayPal (test sandbox)** under the demo-card button. No card on file is needed for PayPal.
- **Phone app:** on **Plan and billing**, pick a paid plan and tap **Pay with PayPal (test)**. The app opens the web app's PayPal page for that upgrade in the browser, with a 30-minute link that can only pay for that plan, for that company, as its owner, and can't be used to sign in. Come back to the app and the plan updates by itself.
- **Prices:** plan prices are in Jamaican dollars, but PayPal charges US dollars, so PayPal is charged at a fixed demo rate of **US$1 = J$155** (Growth J$4,900 = US$31.61, Scale J$14,900 = US$96.13). Billing history still shows the J$ price.
- **Checked on the server:** before the plan changes, the server asks PayPal itself whether the PayPal order is `COMPLETED`, in USD, for exactly the plan's price. Each PayPal order id pays for one charge only (stored on the billing row, unique). Sending the same payment again (PayPal's approval, a reload and the phone app's re-check can all do this, even at the same moment) is safe: the charge is recorded and the plan changed in one statement that skips a duplicate order id, and a repeat for the same company and plan is answered with the plan it already paid for. A payment used by another company, or replayed after the company moved off that plan, is refused. This lives in `changePlan` in `web/src/lib/billing.ts`, after the same owner-only, tenant and seat checks as a demo-card upgrade; the PayPal pieces are in `web/src/lib/paypal.ts` and `web/src/lib/paypalVerify.ts`. If PayPal can't be reached, the plan stays as it is and the owner can tap **Check the PayPal payment again**.
- **Who can pay:** only the owner, as for demo-card upgrades. Admins, members and viewers don't see the option and the API refuses them.
- **Off by default:** without both settings below, no PayPal option shows anywhere and upgrades work exactly as before with the demo cards.

| Setting | Where | What it is |
|---|---|---|
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | web (Vercel) | Client ID of a PayPal **sandbox** app (public; it goes to the browser) |
| `PAYPAL_CLIENT_SECRET` | web (Vercel), server only | Secret of the same sandbox app, used only to check payments with PayPal |
| `PAYPAL_ENV` | web (Vercel) | Leave unset for the sandbox |

The phone app needs no setting: it asks the web app (`GET /api/paypal`) whether PayPal is switched on.

**To test it:** sign in as the owner (owner@ledgerline.demo). In the PayPal developer dashboard (developer.paypal.com), open **Testing tools > Sandbox accounts** and use the **Personal** (buyer) sandbox account's email and password in PayPal's window. The billing history then shows the new plan with the PayPal sandbox order id.

**Database:** this adds one column, `billing.paypal_order_id` (with a unique index). Like the rest of the schema, it is added automatically when the server starts (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS` in `web/src/lib/seed.ts`), so nothing has to be run by hand on Neon. Existing billing rows and the demo logins are unchanged.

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
| Jordan Ellis | ops@ledgerline.demo | Platform operator: the read-only platform console, with real visitors' companies anonymised |

**Keeping the demo tidy.** Everyone shares these logins, so the sample companies look after themselves: what visitors add to them (invoices, customers, expenses, invites, extra companies) is cleared after a day, each sample company goes back to its own plan a day after a visitor changes it, the demo people can't be removed or demoted, and each sample company takes at most 60 additions of each kind a day ("Sign up free to keep going"). The clean-up runs on a demo sign-in, at most every ten minutes (`web/src/lib/demo.ts`). Companies people sign up for themselves are never touched.

**Full platform console.** Set `ADMIN_EMAILS` on the web server (comma-separated) to give those accounts the full console, with company names and owners' emails. Without it, only the demo operator sees the console, and real sign-ups show there as "Customer company #N".

## Stack

- **Web:** Next.js 16 (App Router, route handlers, proxy for CORS), React 19, TypeScript, Tailwind CSS 4, lucide icons
- **Database:** Postgres on Neon (`@neondatabase/serverless`). With no `DATABASE_URL`, an in-memory PGlite database is used so it runs with zero setup. The schema and sample data are created on first request.
- **Auth:** HMAC-signed session tokens (cookie on the web, Bearer token on the phone), scrypt password hashes
- **Mobile:** Expo SDK 58, Expo Router, React Native, SecureStore for the token

## Architecture

```
Phone app (Expo)  ─┐  Authorization: Bearer <token>
                   ├──>  Next.js route handlers (web/src/app/api, on Vercel)  ──>  Postgres (Neon)
Web app (Next.js) ─┘  ll_session cookie            web/src/lib/*: auth, tenant guard, rules
```

Every route starts with `requireCtx()` (company and role), `currentUser()` or `requireOperator()` (platform console), and all business rules (prices, plan limits, seats, totals, who may do what) run on the server.

### Data model

| Table | What it holds |
|---|---|
| `companies` | Tenants: plan, demo card, renewal date; `is_demo` and `demo_plan` mark the sample companies |
| `users` | People: scrypt password hash, active company, `platform_role` (operator / demo_operator) |
| `memberships` | Who is in which company, with role (owner, admin, member, viewer) and status (active, invited) |
| `customers`, `invoices`, `expenses` | A company's records; invoice numbers are unique per company |
| `billing` | Plan charges; `paypal_order_id` is unique, so one PayPal payment pays once |
| `activity` | The audit log of who did what |
| `sign_in_attempts` | Failed sign-ins and sign-ups per hashed network address (rate limit) |
| `app_setup`, `app_schema`, `app_jobs` | First-run seeding claim, schema version, demo upkeep timestamps |

The schema is created and upgraded on first use (`web/src/lib/schema.ts`, `setup.ts`). Once a database records the current schema version, later cold starts skip the schema statements entirely, so two instances starting together no longer race on them.

### API

| Route | What it does |
|---|---|
| `POST /api/auth/signup`, `/login`, `/demo`, `/logout` | Accounts and sessions |
| `GET /api/me` | The signed-in person, their companies, invitations and platform access |
| `POST/PATCH /api/companies` | Start another company, switch company |
| `GET/POST /api/invites` | Invitations waiting for you; accept or decline |
| `GET /api/dashboard` | Figures for the dashboard |
| `/api/customers`, `/api/invoices`, `/api/invoices/[id]`, `/api/expenses`, `/api/expenses/[id]` | Records, filtered by company |
| `/api/team`, `/api/team/[id]` | Invite, change roles, remove |
| `/api/billing`, `/api/billing/paypal`, `/api/billing/pay-link`, `GET /api/paypal` | Plans and billing (demo cards, PayPal sandbox) |
| `GET /api/activity` | The activity log (paid plans) |
| `GET /api/export`, `GET /api/export?table=invoices` | Your company's data as JSON or CSV |
| `GET /api/platform?page=&plan=&health=` | The platform console (operators only, read only) |

### Settings

| Setting | What it is |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string (without it, an in-memory PGlite database is used) |
| `SESSION_SECRET` | Any long random string; signs sessions (required on a deployed server) |
| `ADMIN_EMAILS` | Optional: comma-separated emails that get the full platform console |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` | Optional PayPal sandbox (see above) |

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
