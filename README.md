# Staff Assignment Planner

A Vite + React + TypeScript planner backed by Supabase.

## Required setup

The web app needs a Supabase project; the GitHub repository and Vercel deployment alone do not provide a database.

1. Create or select the Supabase project that will store this planner's data.
2. Apply every SQL migration in `supabase/migrations/` in filename order. You can use the Supabase CLI (`supabase link`, then `supabase db push`) or run the SQL files in the Supabase SQL Editor.
3. In Vercel, open this project's **Settings → Environment Variables** and add the following for every environment you use (at least Production; Preview and Development if needed):
   - `VITE_SUPABASE_URL` — the Supabase project URL.
   - `VITE_SUPABASE_ANON_KEY` — the Supabase publishable/anon key.
4. Redeploy after saving environment variables. Vite embeds `VITE_*` values at build time, so an old deployment will not pick them up.

Do not put a Supabase `service_role` key in a `VITE_*` variable or in GitHub; client-side values are public in the built website. `.env.example` lists the local variable names. Copy it to `.env.local` for local development and fill in the values there.

## Vercel build settings

Vercel should detect this as a Vite project. If settings need to be entered manually, use:

- Framework preset: **Vite**
- Root directory: repository root (`.`)
- Install command: `npm install` (or the detected npm install command)
- Build command: `npm run build`
- Output directory: `dist`

The project has no server-side API routes. Database reads and writes go directly from the browser to Supabase.

## Assignment capacity check

Call-plan headcounts are validated against active staff available for the selected date. If requested headcount is greater than capacity, the plan is not saved and auto-assignment reports the shortfall instead of silently reducing a task type. Existing automatic assignments are checked before replacement, so an invalid plan does not erase them. See `README_MYANMAR.md` for the separate Burmese assignment-logic guide.

## 2027 clean start policy

The planner starts at `2027-01-01`, configured in `src/config/planner.ts`. Assignment generation ignores all dates before that value. The migration `supabase/migrations/20261205100000_clean_start_2027.sql` clears old assignments, imported assignment history, leave rows, call plans, and holidays while preserving employees and task types.

`Weekend` is a normal task/call type in this application. It does not mean Saturday or Sunday is closed. A date is skipped only when it is explicitly present in `public_holidays`.

The clean-start migration is intentionally destructive. Apply it only to the Supabase project that is being reset for this planner. Future assignment history is retained as an audit trail after the reset; the old 2026 history is not used for balancing.

## Local development

```sh
npm ci
cp .env.example .env.local
# Fill in the Supabase project URL and anon key in .env.local
npm run dev
```

Validation commands:

```sh
npm run build
npm run typecheck
npm run lint
```

## Security notice

The current SQL migrations create permissive Row Level Security policies that allow unauthenticated visitors to read and modify planner rows. This is not appropriate for real staff or leave data on a public site. Before using real data, add an authentication flow and change the database policies to restrict access to authorized users. The Supabase anon/publishable key is not a substitute for access control.
