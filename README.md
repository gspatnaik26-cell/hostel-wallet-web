# Hostel Wallet Web (GitHub Pages + Supabase)

Mobile-friendly web version of **Hostel Wallet** built with Vite + React + TypeScript, designed to be hosted free on **GitHub Pages** and synced with **Supabase** (sharing the exact same database schema as the Android APK).

## Features
- Irregular allowance tracking (`+ Dad Sent Money`) & quick expense logging (`INR ₹`)
- Calendar Month View showing Dad's deposit dates, daily spend, end-of-day wallet, and per-week summaries
- All 7 hostel categories (`Hostel Mess / Canteen & Outside Food`, `Fruits`, `Travel / Auto / Bus`, `Mobile Recharge / Subscriptions`, `Books / Printouts / Stationery`, `Outing`, `Misc`) + custom categories
- Low-balance & daily spend limit alerts
- Offline browser cache (`localStorage`) + two-way **Supabase** cloud sync

## Host on GitHub Pages
1. Create a new repository on GitHub (e.g. `hostel-wallet-web`).
2. Push this folder:
   ```bash
   git add .
   git commit -m "Initial Hostel Wallet web app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/hostel-wallet-web.git
   git push -u origin main
   ```
3. In your GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. *(Optional)* Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions → Variables** (or simply paste them directly inside the live website's **Sync & Alerts** tab!).
5. Your live site will publish at `https://<your-username>.github.io/hostel-wallet-web/`.

## Supabase Setup
1. Run `supabase/schema.sql` in your Supabase project's **SQL Editor** (skip if you already ran it for the Android APK!).
2. In **Authentication → URL Configuration**, add your GitHub Pages URL (`https://<your-username>.github.io/hostel-wallet-web/`) to **Redirect URLs** if needed.
3. Sign in with the same email/password on both your Android APK and the website to keep everything synced.
