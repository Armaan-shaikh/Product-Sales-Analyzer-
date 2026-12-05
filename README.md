# PIO Analyser — Product-in-Orders Sales Analytics

A self-hosted, full-stack **Product-in-Orders (PIO)** retail sales analytics platform for multi-region `.csv` and `.xlsx` datasets across stores, products, discounts, market baskets, timing patterns, and data quality.

All ingestion, indexing, analytics, and Excel/CSV exports run **100% locally** on Node.js with zero external database, zero cloud login, and zero LLM/AI API calls.

---

## Quick Start (Zero-Install Windows Portable Mode)

This repository includes a bundled Windows x64 Node.js runtime (`runtime/`), pre-installed `node_modules/`, and a prebuilt production bundle (`dist/`):

```bash
git clone https://github.com/Armaan-shaikh/Product-Sales-Analyzer-.git
cd Product-Sales-Analyzer-
```

Double-click **`Start PIO Analyser.bat`** (or run it from Command Prompt):
1. Uses the bundled portable Node.js v24 runtime (`runtime\node.exe`) — no global Node.js installation required.
2. Starts the local Express server in production mode on **`http://localhost:3000`**.
3. Automatically opens the web app in your default browser.

> **Note:** Keep the terminal window open while using the app. Close the window or press `Ctrl+C` to stop the server.

---

## Core Capabilities (11 Workspace Modules)

| # | Module | Description |
|---|---|---|
| 01 | **Import Data** | Streaming `.csv` & `.xlsx` upload (up to 250 MB/file, 4 MB chunked transfer), SHA-256 duplicate detection, 34-column canonical header normalization, and a built-in 4-region sample dataset. |
| 02 | **Product Info** | Single-SKU deep dive: percentile rank, store coverage %, top/bottom performing stores, region breakdown, and daily sales trend. |
| 03 | **Product Sales** | Ranked product sales table, daily sales & order time series, and regional Average Order Value (AOV) comparison. |
| 04 | **Product Contribution** | Revenue and quantity contribution shares across categories, sub-categories, and individual SKUs with cumulative curves. |
| 05 | **Product Concentration** | Herfindahl-Hirschman Index (HHI), Top-N dependency cohorts, 50% / 80% / 90% Pareto thresholds, and concentration curves. |
| 06 | **Product Assessment Comparison** | Unit-aware side-by-side comparison for up to 6 SKUs or 1 SKU across up to 40 regions/stores. |
| 07 | **Top of Each Store** | Top-N best-selling and Bottom-N slowest active SKUs scoped by store or region. |
| 08 | **Price & Discount Analysis** | Discount leakage, MRP realization %, promo-type effectiveness, category discounting, payment mode split, and top discounted SKUs. |
| 09 | **Product Bundles & Basket Analysis** | Order-grouped market basket mining (Support, Confidence, Lift) and explicit bundle component reporting. |
| 10 | **Timing Analysis (Patterns)** | Intra-month date trends, weekday averages, 24-hour distribution, and 7×24 weekday-hour operational heatmap. |
| 11 | **Product Data Checks** | 14 automated data-hygiene rules, cross-file metadata conflict detection, Clean Row Rate %, and formula-injection-sanitized CSV/XLSX exports. |

---

## Supported PIO Data Schema

The streaming schema mapper (`server/schema.ts`) automatically normalizes regional ERP exports across **6 required** and **28 optional** canonical columns:

* **Required Columns:** `Store Name`, `Order ID` *(falls back to `Invoice Number`)*, `Product ID`, `Product` (Name), `Quantity Ordered`, `Gross Sale`
* **Enriched Optional Columns:** `Store ID`, `Region` *(auto-inferred from filename if absent)*, `Reference Order ID`, `Invoice Number`, `Order Sub ID`, `Order Date`, `Order Time`, `Size`, `Category`, `Brand`, `Sub Category`, `Barcode`, `Batch Variant ID`, `HSN / SAC Code`, `Unit`, `Void Amount`, `MRP`, `Void Quantity`, `Void Date`, `Void Time`, `Void Flag`, `Manufacturer ID`, `Discount Total Value`, `Discount Remarks`, `Discount IDs`, `Discount Names`, `Payment Mode`, `Bundle ID`, `Bundle Name`

---

## Tech Stack & Architecture

* **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Recharts 3, Lucide React
* **Backend:** Node.js 24, Express 4 (`server.ts`, port `3000`), Multer (multipart + 4 MB chunked `application/octet-stream` uploads)
* **Parsing & Export:** `csv-parse` (streaming CSV), `exceljs` (streaming `.xlsx` ingestion + styled `.xlsx` workbook exports across 24 list views)
* **Storage:** Session-scoped in-memory `DatasetSlice` maps (`server/store.ts`) with compact `Uint32Array` basket indexing — all uploaded data stays local in server RAM.
* **No External AI/Auth Calls:** `@google/genai` and `dotenv` remain inactive from the original project template; all analytics run deterministically on the local server.

---

## Project Structure

```text
Product-Sales-Analyzer-/
├── Start PIO Analyser.bat      # One-click Windows portable launcher
├── runtime/                    # Bundled Windows x64 Node.js v24 + npm
├── server.ts                   # Express 4 API server & Vite/static host (port 3000)
├── server/
│   ├── ingest.ts               # Streaming CSV/XLSX parser & async job manager
│   ├── schema.ts               # 34-column regex header matcher & value parsers
│   ├── store.ts                # In-memory analytical indexes & query engine
│   ├── exportXlsx.ts           # Styled Excel (.xlsx) workbook generator
│   └── sampleData.ts           # Built-in 4-region sample dataset generator
├── src/
│   ├── App.tsx                 # Main workspace shell, scope filters & routing
│   ├── types/pio.ts            # Shared TypeScript DTO contracts
│   ├── lib/format.ts           # Formatting & API fetch helpers
│   └── components/             # UI modules for all 11 analytical views
├── dist/                       # Prebuilt production frontend bundle
├── package.json
└── vite.config.ts
```

---

## REST API Overview

| Group | Endpoints |
|---|---|
| **System & Upload** | `GET /api/health`, `POST /api/upload`, `POST /api/upload/init`, `POST /api/upload/chunk`, `POST /api/upload/complete`, `POST /api/upload/abort` |
| **Workspace & Jobs** | `POST /api/sample`, `GET /api/jobs`, `GET /api/jobs/:jobId`, `GET /api/overview`, `DELETE /api/files/:fileId`, `POST /api/reset` |
| **Analytics** | `GET /api/products`, `GET /api/products/:productId`, `GET /api/analytics/sales`, `GET /api/analytics/contribution`, `GET /api/analytics/concentration`, `GET /api/analytics/comparison`, `GET /api/analytics/top-of-store`, `GET /api/analytics/price-discount`, `GET /api/analytics/basket`, `GET /api/analytics/timing`, `GET /api/analytics/data-checks` |
| **Exports** | `GET /api/export/xlsx` (24 list views), `GET /api/analytics/data-checks/export` (sanitized CSV) |

---

## Developer Commands

If you are editing the source code locally:

```bash
# Development server (Express + Vite HMR on port 3000)
npm.cmd run dev

# TypeScript type check
npm.cmd run lint

# Build production frontend bundle into dist/
npm.cmd run build

# Run production server (set NODE_ENV=production first)
node server.ts
```

*(On Windows PowerShell, use `npm.cmd` if `npm.ps1` is restricted by script execution policy.)*
