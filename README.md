# Savora — Nutrition, Meal Planning & Culinary Intelligence

Savora is a **local-first, cloud-ready** nutrition tracking, recipe nutrition calculation, meal planning, hydration, and grocery management web platform built with React, TypeScript, Tailwind CSS, IndexedDB, and an Express server-side food search proxy.

## Implementation Status & Architecture Honesty

| Layer / Integration | Status | Notes |
| --- | --- | --- |
| **Local-First Persistence (IndexedDB)** | **Implemented & Active** | Works immediately after `npm install` with zero backend credentials. Stores profiles, diary logs, custom foods, recipes, meal plans, groceries, hydration, and weight measurements locally. |
| **Nutrition & Unit Calculation Engine** | **Implemented & Tested** | Centralized pure TypeScript engine (`src/calculations/`) with Vitest unit tests. Preserves missing nutrients as `null` (never zero) and marks estimated values explicitly. |
| **Global & East African Food Catalog** | **Implemented** | Includes Kenyan & East African staples (Ugali, Sukuma Wiki, Githeri, Mukimo, Nyama Choma, Chapati, Matoke, Mandazi, Tilapia) alongside international foods, clearly labeled as `Local Reference Sample` or `Estimated`. |
| **Open Food Facts Search & Barcode Proxy** | **Implemented (Keyless)** | Free, open-source food search and barcode lookup via `/api/foods/search` and `/api/foods/barcode/:code` with server caching and rate limiting. Requires internet access; falls back cleanly offline. |
| **USDA FoodData Central Adapter** | **Architected / Optional Key** | Server-side adapter ready in `server/foodProviders.ts`. Activates automatically when `USDA_FDC_API_KEY` is provided in `.env.local`. |
| **Firebase Auth & Cloud Firestore Sync** | **Architected / Future-Ready** | Clean auth & repository adapters (`src/services/auth/authService.ts`, `src/repositories/remote/firebaseRepository.ts`), schema blueprint (`firebase-blueprint.json`), and hardened security rules (`firestore.rules`). Inactive until `VITE_FIREBASE_*` credentials are configured. |

## Architecture Overview

```
Application UI (React + Tailwind CSS, Light & Dark Themes)
  └── Dashboard · Diary · Food Database · Nutrition · Planner · Recipes · Groceries · Hydration · Analytics · Settings
        │
Application Services & Calculation Engine
  └── nutritionEngine.ts · unitConverter.ts · foodSearchService.ts · authService.ts · syncService.ts
        │
Repository & Integration Layer
  ├── Local Implementation: IndexedDbRepository (src/repositories/local/indexedDbRepository.ts)
  ├── Remote Cloud Adapter: FirebaseSyncAdapter (src/repositories/remote/firebaseRepository.ts)
  └── Food API Proxy: Express / Serverless (/api/foods/search, /api/foods/barcode/:code)
```

## Quick Start (Local Development)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Optional environment configuration**
   ```bash
   cp .env.example .env.local
   ```
   Leave variables empty to run in full **Local-First Mode**.

3. **Run development server (port 3000)**
   ```bash
   npm run dev
   ```

4. **Run unit tests**
   ```bash
   npm run test
   ```

5. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   ```

## External API Credentials & Costs

- **Open Food Facts**: Free, open-source (ODbL), **no API key required**. Subject to polite User-Agent and reasonable rate limiting.
- **USDA FoodData Central (Optional)**: Free API key available at `fdc.nal.usda.gov`. Add `USDA_FDC_API_KEY` server-side in `.env.local` (never prefix with `VITE_`).
- **Firebase Authentication & Cloud Firestore (Optional)**: Has a free Spark tier with daily read/write quotas. Add `VITE_FIREBASE_*` keys to `.env.local` and deploy `firestore.rules` to enable cloud sign-in and synchronization.

## Deployment

### Vercel
Includes `vercel.json` and `/api/*` serverless endpoints. Connect your repository in Vercel, set optional environment variables (`USDA_FDC_API_KEY`, `VITE_FIREBASE_*`), and deploy.

### Netlify
Includes `netlify.toml` configured for `npm run build` publishing `dist/` with SPA route fallback and security headers. (Note: For serverless `/api/*` proxy routes on Netlify, configure Netlify Functions or deploy the Express server on a Node host.)

### Node.js Host (Docker / Cloud Run / VPS)
```bash
npm run build
NODE_ENV=production npm start
```

## Security & Privacy Highlights

- Private server API keys (`USDA_FDC_API_KEY`, `GEMINI_API_KEY`) stay strictly on the server and are never exposed to client bundles.
- All user-entered data is validated with Zod schemas (`src/schemas/validation.ts`).
- `firestore.rules` enforces default-deny and strict owner-only (`request.auth.uid == userId`) access across all user subcollections.
- Users can export a full JSON backup or permanently erase all local records from Settings at any time.
