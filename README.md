# Expense Calculator

A simple, powerful expense tracker built for managing a **home renovation**: every bill, payment, vendor and budget in one place. It works on a computer and on a phone, can be installed like an app, and keeps working without internet.

## What it does

- **Quick entry**: big amount box with a built-in calculator (type `20*380 + 150` or use the keypad), quantity × rate helper (e.g. 50 bags × ₹390), "Today / Yesterday" buttons, smart suggestions from earlier entries, and "Save & add next" for a pile of bills.
- **Payments and dues**: mark each bill *Paid*, *Part paid* or *Not paid yet*, record instalments later, and see the balance due everywhere. "Pay vendor" settles a vendor's oldest bills first.
- **Vendors and people**: contractors, shops and workers with phone numbers, one-tap **Call** and **WhatsApp**, and what was billed, paid and still due.
- **Budget**: a total budget plus optional per-category budgets, with clear warnings when a budget is nearly used up or exceeded.
- **Reports**: spending by category, room/area, vendor, month and payment method, for any date range. Tap a row to see those expenses.
- **Export and share**: Excel (CSV) export, a printable / Save-as-PDF report, and a text summary to share on WhatsApp.
- **Bill photos**: snap or attach receipts. Photos are compressed on the device.
- **Search and filters**: search by item, vendor, notes or amount, and filter by category, room, vendor, status and date.
- **Backup and import**: one-file backup (including photos) and restore, plus import from an existing Excel sheet saved as CSV (a template is provided).
- **Sync across devices (optional)**: use the same data on the PC and the phone (see below).
- Light and dark theme, works offline, installable (PWA), and keyboard shortcuts on desktop (`N` new expense, `/` search).

## Deploy on Vercel (about 2 minutes)

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New → Project**, pick this repository, and click **Deploy**. Vercel detects everything (Vite) automatically, so no settings are needed.
3. Open the URL Vercel gives you. That's it.

> The app code lives on the branch `claude/expense-calculator-app-b8c3fc`. Merge it into `main` (or pick that branch in Vercel → Settings → Git → Production Branch) so Vercel deploys it.

Without any further setup, all data is saved **in the browser on each device** and works offline. To use the same data on the computer and the phone, switch on sync:

## Sync across devices (optional, free)

1. In your Vercel project open **Storage** → **Create Database** → choose **Upstash for Redis** (free plan) → create it and **Connect** it to this project.
   Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` to the project automatically.
   (If you add a prefix while connecting, the variable names change: make sure these two names exist, or add them by hand from the Upstash console. `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work.)
2. In **Settings → Environment Variables** add `APP_PASSCODE` with a passcode that is hard to guess (it protects your data).
3. **Deployments → ⋯ → Redeploy**.
4. On each device open the app → **Settings → Sync across devices** → enter the passcode once. A brand-new device can also choose **Connect with passcode** on the welcome screen.

How it works: every device keeps a full copy and keeps working offline. Changes are merged record by record (the newest edit wins, and deletions sync too). Saves are atomic, so two devices saving at the same moment never overwrite each other. Wrong passcodes are rate-limited.

## Install on the phone

- **Android (Chrome)**: open the site → menu ⋮ → **Install app** / **Add to Home screen**.
- **iPhone (Safari)**: open the site → **Share** → **Add to Home Screen**.

## Data and privacy

- Data stays in the browser of each device unless sync is switched on. With sync, it is stored in **your own** Upstash database and nothing is sent anywhere else.
- Use **Settings → Download backup** now and then to keep a copy.
- Clearing the browser's site data deletes the local copy (synced data stays in the cloud).

## Development

```bash
npm install
npm run dev        # http://localhost:5173 (sync shows "not switched on" in dev)
npm test           # unit tests (calculator, merging, CSV import/export, store, sync API)
npm run build      # type-check + production build into dist/
```

Stack: React 19, TypeScript, Vite, Tailwind CSS, Zustand, vite-plugin-pwa. One Vercel Function (`api/sync.ts`) handles sync.

```
api/sync.ts            Cloud sync endpoint (Upstash Redis, compare-and-set, passcode, rate limit)
src/lib/               Data model, store, merge/sync engine, calculations, CSV, backup, formatting
src/components/        UI building blocks, expense form, details, charts, layout
src/pages/             Dashboard, Expenses, Vendors, Budget, Reports, Settings, printable report
tests/                 Vitest unit tests
```
