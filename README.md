# CSE Placement Portal

Comprehensive placement management and recruitment tracking portal for the **Department of Computer Science and Engineering**, **Sri Eshwar College of Engineering, Coimbatore**.

Built to manage student placement readiness, company-wise multi-round recruitment drives, technical domain eligibility matching, academic records, and formatted Excel reporting in one unified web application.

---

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, Turbopack, TypeScript strict mode)
- **UI & Styling:** React 19, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide React
- **Forms & Validation:** React Hook Form, Zod
- **Database & Auth:** Supabase (PostgreSQL, Auth, Row-Level Security, RPCs)
- **Excel Processing:** `xlsx` (SheetJS) for workbook import parsing, `exceljs` for styled `.xlsx` report generation
- **Charts & Visualizations:** Recharts (lazy-loaded client bundle)
- **Testing:** Vitest (`vitest run`)

---

## Key Features

### 1. Placement Dashboard (`/dashboard`)
- **KPI Cards** (clickable navigation to corresponding pages):
  - **Row 1 (STATUS sheet):** `Total Strength`, `Placed`, `Non Placed`, `Japanese Training`, `Not Interested` (reconciles `Placed + Non Placed + Japanese Training + Not Interested = Strength`)
  - **Row 2 (STATISTICS sheet):** `Companies (Offers)`, `Highest Package`, `Least Package`, `Average Package` (monthly stipends are excluded from package figures)
- **Visual Analytics:** Section-wise placement area chart and overall status distribution donut chart
- **STATUS Table:** Same layout as the workbook — `Section | Placed | Non Placed | Interested | Japanese training | Not Interested | Strength`, a Total row, and **Percentage = Placed ÷ Interested** (Interested = Strength − Not Interested). Only sections that have students are listed.
- **Category Table:** `Category (Non Placed)` / `Category (Placed)` by student category (A/B/C), as in the STATUS sheet
- **Company Offer Summary:** Searchable/sortable company offer table with `Import Offers`, `Export STATISTICS sheet`, `+ Add Company`, and per-company offer inspection drawer

### 2. Master Data (`/master-data`)
- Complete batch student directory across all placement statuses (`Placed`, `Non-Placed`, `Interested`, `Not Interested`)
- Section tabs (`A–D`), status filter, and instant search by name, register number, roll number, email, or mobile
- **Centered Student Profile Modal:** Displays academic snapshot (`CGPA`, `10th %`, `12th / Diploma %`, `Arrears`), **Final Placement & Offers**, personal/contact details, **Company Participation History** (all attended drives, eliminated round & date, inline round-by-round badges), and status change audit history
- **Export Master Data:** Exports all 20 standard columns (`S No` through `Address`, leaving missing fields blank)

### 3. Company-wise Recruitment Drives (`/recruitment`, `/recruitment/[driveId]`)
- Create and manage company recruitment drives with custom job roles, packages, drive dates, eligibility criteria (`Min CGPA`, `Max Standing Arrears`, `Allowed Sections`), and required technical domains (`ANY` / `ALL` matching)
- **Configurable Rounds:** Add, edit, reorder, and delete rounds (protected when dependent results exist)
- **Round-wise Result Management:** Individual and bulk updates (`Applied`, `Shortlisted`, `Cleared`, `Eliminated`, `On Hold`, `Withdrawn`, `Finally Selected`) with automatic progression to the next round
- **Automatic Placement Sync:** Marking `FINALLY_SELECTED` updates the student's status to `placed`, creates a placement offer record, preserves participation history, and revalidates all portal views
- **Company-wise Excel Report & Preview:** Preview and export 3-sheet `.xlsx` reports (`STUDENT PROFILES`, `DOMAIN SUMMARY`, `COMPANY DRIVE DETAILS`) with configurable contact sharing (`Official Email`, `Personal Email`, `Mobile No`)

### 4. Company Round Sheet (`/company-round-sheet`)
- **Sheet view (students × companies):** the workbook's Company round Sheet — one row per student (`S.no`, `STATUS`, `ROLL NO`, `NAME`, `DEPT`, `GENDER`) and one column per company drive, each cell `Not Eligible`, `Eliminated R1…Rn`, `Attended`, `Absent`, `Not Attended` or `Placed`. Updates live as round results are recorded in each drive; export it in the workbook layout (`/api/exports/company-round-matrix`)
- **Application list:** centralized round-by-round participation and elimination tracker across all company drives
- Displays eliminated students with exact **Eliminated Round**, **Eliminated Date**, and coordinator remarks
- Filter by **Company**, **Result**, **Section**, and text search, and export a 2-sheet `.xlsx` report (`COMPANY ROUND SHEET` + `COMPANY ROUND SUMMARY`)

### 5. Domains & Skills Management (`/domains`)
- Manage normalized technical domains (Full Stack Development, Cloud Computing, AI, ML, Data Science, Cybersecurity, DevOps, Java/Python/Mobile Development, Software Testing, Data Analytics, UI/UX Design, plus custom domains)
- Assign multiple domains and technical skills per student, filter using `ANY` or `ALL` domain matching, and export filtered `.xlsx` workbooks (`/api/exports/domains`)

### 6. Student Status & Academic Modules
- **Placed Students (`/placed`):** Track student offers, multiple offers, internship durations/stipends, and add/edit/delete offers
- **Non-Placed (`/non-placed`) & Not Interested (`/not-interested`):** Manage eligible and opted-out students, aspirations, status changes, and profiles
- **Japanese Training (`/japanese-training`):** Students on the Japanese training track (own placement status, same columns as NON_PLACED)
- **CGPA & Academics (`/cgpa`):** Semester-wise CGPA, 10th/12th/Diploma percentages, and arrear tracking

### 7. Excel Import / Export (`/imports`)
- **Workbook sheets:** `NON_PLACED`, `NOT_INTERESTED`, `Japanese training`, `PLACED`, `CGPA` and `Company round Sheet` are imported; `STATUS` and `STATISTICS` are recalculated from the data, and other sheets (e.g. `Department Initiatives`) are ignored. Header rows are detected automatically (titled or untitled sheets)
- **Identity protection:** a row that reuses another student's register number is skipped (so it can never overwrite that student), and a roll number that belongs to a differently named student in the CGPA / Company round Sheet is cleared; both are reported as row errors. Spelling variants (e.g. `SRIRAM N` / `SRI RAM N`) are treated as the same student
- **Workbook Preview & Conflict Resolution:** Supports full-workbook or single-sheet uploads (`.xlsx`), merged section/class cell propagation, `"PASS"` / `℅` / fractional percentages, `dd.mm.yyyy` dates, international phone numbers, `K`-unit vs `LPA`/`CTC` package parsing, and duplicate `Roll No` conflict handling
- **Import History & Error Reports:** Tracks every import batch and allows downloading row-level error reports (`/api/imports/errors/[id]`)

### 8. Administration (Admin Role Only)
- **Staff & Settings (`/settings`):** Create staff accounts directly with email, password, and role (`admin` / `coordinator`), invite staff by email, activate/deactivate accounts, change roles, and manage active academic batches
- **Audit Logs (`/audit-logs`):** Chronological activity trail of imports, status changes, offers, drives, and staff actions

---

## Project Structure

```text
src/
├── app/
│   ├── (auth)/login/              # Full-screen light-theme staff login
│   ├── (dashboard)/               # Protected App Router pages & server actions
│   │   ├── dashboard/             # STATUS & Company Statistics dashboard
│   │   ├── master-data/           # Complete student master directory
│   │   ├── recruitment/           # Recruitment drives list & [driveId] workspace
│   │   ├── company-round-sheet/   # Cross-company round & elimination sheet
│   │   ├── domains/               # Technical domains & skills assignment
│   │   ├── placed/                # Placed students & offers
│   │   ├── non-placed/            # Eligible / non-placed students
│   │   ├── not-interested/        # Opted-out students
│   │   ├── cgpa/                  # Academic & CGPA records
│   │   ├── imports/               # Excel import/export center
│   │   ├── settings/              # Admin staff & batch management
│   │   └── audit-logs/            # Admin audit log viewer
│   └── api/
│       ├── exports/[sheet]/       # Dynamic .xlsx export endpoint
│       ├── exports/drive-report/  # Drive-specific report preview & export
│       └── imports/               # Preview, confirm, history, and error reports
├── components/                    # UI components (shadcn/ui, tables, drawers, charts)
├── constants/                     # Roles, statuses, sections, round result metadata
├── lib/
│   ├── excel/                     # SheetJS readers, normalizers, and sheet parsers
│   ├── permissions/               # Role & permission guards (React cache()-memoized)
│   ├── security/                  # Rate limiter, PostgREST & CWE-1236 sanitizers
│   ├── supabase/                  # SSR, browser, admin clients, and RPC helpers
│   └── validations/               # Zod schemas
├── services/                      # Server-side business logic & Supabase queries
├── types/                         # TypeScript definitions & generated DB types
└── __tests__/                     # Vitest unit tests
supabase/
└── migrations/                    # PostgreSQL schema, RPCs, RLS policies & indexes
```

---

## Prerequisites

- **Node.js:** `>= 22.0.0` (LTS)
- **npm**
- A **Supabase** project with the SQL migrations in `supabase/migrations/` applied in order (`002` → `011`). To start completely fresh, run `supabase/reset-all-data.sql` in the Supabase SQL Editor: it permanently empties every data table (students, companies, offers, drives, imports, audit logs, batches), keeps staff accounts and the domain list, and creates an empty active batch 2027 (edit the year in the script if needed). To clear the old mock/sample records (from the former seed scripts) before testing with real data, run `supabase/remove-mock-data.sql` once in the Supabase SQL Editor; it removes only the fictional records and keeps staff accounts, batches and real data. If the database is behind the code, every page shows a **Database update required** banner, and failed saves say to apply the migrations instead of showing a generic error (the technical cause is written to the server log).

---

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` and set your Supabase credentials:

   ```bash
   cp .env.example .env.local
   ```

   Supported environment variables:
   - `NEXT_SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) — Your Supabase project URL
   - `NEXT_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — Your Supabase anon/publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` — Server-only service role key (used for admin user creation/invites; never exposed to the browser)

3. **Apply Supabase migrations:**

   Run the SQL files in `supabase/migrations/` in chronological order in your Supabase SQL Editor (or via Supabase CLI):
   - `002_cse_placement_schema_v2.sql`
   - `003_student_crud_rpc.sql`
   - `004_idempotent_placed_import.sql`
   - `005_recruitment_drives_and_domains.sql`
   - `006_performance_indexes.sql`
   - `007_performance_optimizations.sql` (aggregation RPCs, set-based import RPCs, RLS InitPlan policies)
   - `007_unique_company_names.sql`
   - `008_security_and_integrity_fixes.sql` (tamper-proof audit actors, append-only history tables, round-reorder validation, duplicate status-history fix, stipend-aware package statistics)
   - `009_fix_excel_import_rpcs.sql` (repairs the student / placed / CGPA bulk-import RPCs, which failed at runtime in databases where the original `007` was applied)
   - `010_full_workbook_support.sql` (Japanese training status, STATUS-sheet percentage and category breakdown, Company round Sheet import, case-insensitive company matching for PLACED)
   - `011_stipends_are_not_packages.sql` (Highest / Least / Average Package count only annual packages: monthly stipends and rupee amounts below one lakh such as "45k" are excluded)

4. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build the production bundle
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run Vitest unit tests (`vitest run`), including an Excel preview → confirm round-trip over the workbooks in `test-sheets/`

- `bash supabase/tests/run-db-tests.sh` — Apply every migration to a throwaway Postgres container and run the database tests (RLS, RPCs, triggers; requires Docker)

### Operations endpoints

- `GET /api/health` — liveness probe (no auth, no external calls); `GET /api/health?deep=1` also checks that Supabase Auth is reachable.
- Server errors are logged as single-line JSON (`event: "request_error"`) via `src/instrumentation.ts`; the `digest` matches the reference users see on error pages.
- In production the server refuses to start if required Supabase environment variables are missing or the service-role key is exposed through a `NEXT_PUBLIC_*` variable.

---

## Security & Deployment (Vercel)

- **Security Protections:**
  - Role-based access control (`admin` / `coordinator`) enforced in Next.js proxy middleware, Server Components, Server Actions, API routes, and PostgreSQL Row-Level Security (RLS)
  - Login brute-force rate limiting (`src/lib/security/rate-limit.ts`)
  - PostgREST filter sanitization, `.xlsx` ZIP magic-byte verification, same-origin checks on mutating API routes, and CWE-1236 spreadsheet formula-injection neutralization
  - HTTP security headers (`HSTS`, `CSP` without `unsafe-eval` in production, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`)
  - Server-side re-validation of every import row echoed back by the browser, UUID validation on all server-action IDs, and database errors mapped to safe messages (no table/constraint names leak to the client)
  - Audit-log and status-history actors are set from the caller's JWT by database triggers, so they cannot be spoofed
- **Operational notes:**
  - The login rate limiter is in-memory per server instance. For a strict global limit across serverless instances, back it with a shared store (e.g. Upstash Redis).
  - Apply every migration (including `008`) before deploying a new build.
- **Deploying to Vercel:**
  - Add `NEXT_SUPABASE_URL`, `NEXT_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in **Vercel Project Settings → Environment Variables** before building/redeploying.
