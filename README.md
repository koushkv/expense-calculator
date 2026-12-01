# Expense Calculator

A simple expense tracker for a **home renovation**. Add what you pay, and always see how much has been spent and how much of the budget is left. Made to be easy for anyone to use, on a computer or a phone. It can be installed like an app and works without internet.

## What it does

- **Home** shows the overall picture: a ring with *Spent* and *Remaining* against your budget, a warning as the budget runs low or is exceeded, where the money went (by category or by month), and the latest expenses.
- **Add Expense** is one screen: a big amount box (with a calculator, so `20*380 + 150` also works), *What for?*, a category, and the date (today by default). *Paid to*, a note and a bill photo are optional.
- **Your own categories**: tap **+ New** while adding an expense to create any category that's missing; it gets a fitting icon automatically. Rename, recolour or delete categories in Settings.
- **Expenses** lists everything by month with month totals. Search for anything (an item, a shop, a person, an amount) or pick a category, and the total updates.
- **Settings**: project name, budget, currency, share a summary on WhatsApp, print or save a PDF report, download for Excel, backup and restore, import from Excel, sync across devices, light/dark theme.

## Deploy on Vercel (about 2 minutes)

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New → Project**, pick this repository, and click **Deploy**. Vercel detects everything (Vite) automatically, so no settings are needed.
3. Open the URL Vercel gives you. That's it.

Every push to `main` redeploys the site automatically.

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
npm test           # unit tests (calculator, totals, merging, CSV import/export, store, sync API)
npm run build      # type-check + production build into dist/
```

Stack: React 19, TypeScript, Vite, Tailwind CSS, Zustand, vite-plugin-pwa. One Vercel Function (`api/sync.ts`) handles sync.

```
api/sync.ts            Cloud sync endpoint (Upstash Redis, compare-and-set, passcode, rate limit)
src/lib/               Data model, store, merge/sync engine, calculations, CSV, backup, formatting
src/components/        UI building blocks, expense form, category pills, budget ring, layout
src/pages/             Home, Expenses, Settings, printable report
tests/                 Vitest unit tests
```
