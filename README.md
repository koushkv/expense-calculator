# Expense Calculator

A simple expense tracker for a **home renovation** (or a wedding, a trip, a new house, monthly household costs…). Add what you pay, and always see how much has been spent and how much of the budget is left. The whole family can log in and see the same expenses, on a computer or a phone. It can be installed like an app and keeps working without internet.

## What it does

- **Home** shows the overall picture: a ring with *Spent* and *Remaining* against your budget, a warning as the budget runs low or is exceeded, payments (paid / partly paid / to be paid), where the money went (by category or by month), and the latest expenses.
- **Add Expense** is one screen: a big amount box (with a calculator, so `20*380 + 150` also works), *What for?*, a category, and the date (today by default). *Paid to*, a note and a bill photo are optional.
- **Paid, Partly paid or To be paid**: mark each bill. Partly paid asks how much was paid so far and shows the balance. Home shows all three with their totals and what's still to pay; tap one to see those bills. (Entries from before this option existed count as paid.)
- **Categories that fit the project**: the project name picks a matching set of categories (e.g. "Akka Wedding" → Venue, Catering, Decoration, Jewellery…; "Goa Trip" → Tickets, Stay, Food…). Tap **+ New** while adding an expense to create any category that's missing.
- **Expenses** lists everything by month with month totals. Search for anything (an item, a shop, a person, an amount, who added it) or pick a category, and the total updates.
- **Family accounts**: everyone logs in with their own username and password and sees the same expenses. Each entry shows who added it. **You (the administrator) decide who gets in.**
- **Settings**: project name, budget, currency, categories, share a summary on WhatsApp, print or save a PDF report, download for Excel, backup and restore, import from Excel, light/dark theme.

## Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New → Project**, pick this repository, and click **Deploy**. Nothing needs to be configured.
3. Every push to `main` redeploys the site automatically.

Without the next step, the site still works, but each device keeps its own separate data.

## Family accounts (switch on once, about 5 minutes, free)

> The app shows these same steps: open the site → **Settings → Share with the family**. Its **Check Again** button takes you straight to creating your administrator account once storage is on.

### 1. Switch on cloud storage

1. In your Vercel project open **Storage** → **Create Database** → choose **Upstash for Redis** (the free plan is plenty) → create it and **Connect** it to this project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
   *(If you choose a prefix while connecting, make sure the variables are still named exactly that. `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work.)*
2. **Deployments → ⋯ → Redeploy**.

### 2. Create the administrator account (do this straight away)

Open the website. It shows **Set Up Your Family Account**. The first account created becomes the **administrator**, so create yours right after redeploying.

### 3. Add the family

In **Settings → People & access**:

- **Add Person**: enter a name, username and password (one is suggested), then send the login on WhatsApp with one tap.
- **What they can do**:
  - **Admin**: also manages people.
  - **Member**: adds and edits expenses.
  - **View only**: can only look.
- **Requests to join**: people can also tap *Ask to join* on the login screen. They can't see anything until you approve them. You can switch requests off.
- Tap a person to change their role, **turn their access off**, set a new password, or remove them. Changes to access take effect immediately: they are logged out on every device.

### Moving existing expenses into the account (no data loss)

Expenses entered before accounts were switched on are saved in the browser of the device where they were entered. When someone logs in on that device, the login screen shows **"Keep the N expenses on this device"**. Leave it ticked and they are added to the family account for everyone. Make sure the person entering them has the **Member** or **Admin** role, because view-only people can't add expenses.

If you had used the earlier passcode sync, that cloud data is already part of the family account.

### Forgotten passwords

The administrator can set a new password for anyone in **People & access**. To let someone (including the administrator) reset their own password, add an environment variable `ACCOUNT_RECOVERY_CODE` in Vercel with a secret phrase, redeploy, and use **Forgot password?** on the login screen.

### Security

- Passwords are stored as one-way hashes (scrypt), never in readable form.
- Logins are long random tokens, and only their hash is stored.
- Wrong passwords are rate-limited.
- Changing a password logs out the other devices.
- Saves are atomic, so two people saving at the same moment never overwrite each other.

## Install on the phone

- **Android (Chrome)**: open the site → menu ⋮ → **Install app** / **Add to Home screen**.
- **iPhone (Safari)**: open the site → **Share** → **Add to Home Screen**.

## Data and privacy

- With family accounts, expenses are stored in **your own** Upstash database, and each logged-in device keeps a copy so it works offline. Logging out removes the copy from that device (the app first makes sure everything has been saved).
- Without family accounts, data stays in the browser of each device. Use **Settings → Download backup** now and then.

## Development

```bash
npm install
npm run dev        # http://localhost:5173 (device-only mode in dev)
npm test           # unit tests (calculator, totals, templates, merging, CSV, store, accounts API)
npm run build      # type-check + production build into dist/
```

Stack: React 19, TypeScript, Vite, Tailwind CSS, Zustand, vite-plugin-pwa. One Vercel Function (`api/sync.ts`) handles accounts and shared data.

```
api/sync.ts            Accounts, roles, sessions and shared data (Upstash Redis, compare-and-set)
src/lib/               Data model, store, sync engine, templates, calculations, CSV, backup, formatting
src/components/        UI building blocks, login, onboarding, expense form, category pills, budget ring, layout
src/pages/             Home, Expenses, Settings, People (admin), printable report
tests/                 Vitest unit tests
```
