# CSE Placement Portal

Internal placement management portal for the **Department of Computer Science and Engineering**, **Sri Eshwar College of Engineering, Coimbatore** (initial batch: 2028).

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript strict mode)
- **Runtime:** Node.js 22 LTS
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide React
- **Forms & Validation:** React Hook Form, Zod
- **Database & Auth:** Supabase (Postgres, Auth, Row-Level Security)
- **Excel:** SheetJS (`xlsx`) for import parsing, `exceljs` for styled exports
- **Charts:** Recharts

## Prerequisites

- Node.js 22 LTS (or newer compatible LTS)
- npm
- A Supabase project with the database schema applied (`supabase/migrations/`)

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

   ```bash
   cp .env.example .env.local
   ```

   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — Server-only service role key (used only for inviting staff; never expose to the client)

3. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build the production bundle
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
