# GridWallet (PKR)

Offline-first personal savings tracker and virtual wallet web app built with modular HTML, CSS, and JavaScript for GitHub Pages and mobile packaging.

## Features
- **Preset Savings Charts:** 30, 50, 100, and 365 Days challenges, 52 Weeks challenge, and 10K / 50K / 100K / 500K PKR grids.
- **Custom Chart Builder:** Create, switch, edit title/color, and delete custom grids with fixed, incremental, or random amounts.
- **Interactive Grid Counter:** Tap tiles to cycle Tick / Cross / Clear; long-press for notes and status editing, plus Undo and Random Challenge.
- **History & Calendar:** Daily saving logs with search, edit, delete, and a monthly active-days calendar view.
- **Stats, Goals & Achievements:** Automatic totals, remaining balance, streak counter, SVG completion chart, savings goals, and badges.
- **Virtual Wallet:** Track manual deposits, withdrawals, and available balance (record-keeping only, no banking or transfers).
- **Privacy & Portability:** Offline `localStorage` persistence, 4-digit PIN lock, Urdu (RTL) / English (LTR), Light/Dark theme, JSON backup/restore, CSV export, and print/PDF support.

## Repository Structure
- `index.html` — Layout, 6 bottom-navigation screens, and modals
- `styles.css` — Light/Dark themes, navy & gold accents, responsive grid, and print styles
- `app.js` — Charts, counter logic, wallet, goals, translations, PIN lock, and import/export
- `manifest.json` — Standalone web app metadata

## Live Setup (GitHub Pages)
1. Go to **Settings → Pages**.
2. Select branch `main` and folder `/ (root)`.
3. Save and open the generated URL.

## Disclaimer
Personal savings tracking only — not a trading, banking, or money-transfer service.

Crafted by **AK Designs**.
