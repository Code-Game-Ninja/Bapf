# Copilot Instructions for BAPF

## Build, test, and lint commands

Use Node.js 20+ (`.github/workflows/ci.yml` uses Node 20).

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
npx tsc --noEmit
npm run db:push
```

Vitest:

```bash
npm test
npm run test:watch
npm run test:coverage

# Single test file
npx vitest run tests/services/policy.service.test.ts

# Single test by name
npx vitest run -t "role enforcement"
```

Playwright E2E:

```bash
npx playwright test

# Single spec
npx playwright test e2e/critical-flow.spec.ts

# Single test in a spec
npx playwright test e2e/critical-flow.spec.ts -g "Login with valid credentials"
```

Common required env vars for local/CI runs:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

## High-level architecture

- Framework: Next.js 16 App Router (`app/`) with React 19 and TypeScript.
- Backend/data: Supabase (Auth, Postgres, Storage, Realtime). `lib/supabase/server.ts` uses `service_role` for server-side/admin API operations; `lib/supabase/client.ts` is the browser client.
- Route protection model:
  - `proxy.ts` applies security headers globally, refreshes Supabase session cookies, and requires Bearer tokens for `/api/*` except public paths like `/api/health`.
  - Dashboard route auth is client-side in `components/layouts/dashboard-layout.tsx` via `AuthProvider`.
- API layer: `app/api/**/route.ts` handlers call shared security/auth helpers (`lib/api/protect.ts`, `lib/api/auth-middleware.ts`) and then operate with Supabase admin client.
- Domain structure is module-based (customers, policies, renewals, attendance, documents, reports, settings) across:
  - dashboard pages in `app/dashboard/*`
  - service wrappers in `lib/services/*`
  - hooks in `lib/hooks/*`
  - shared types in `lib/types/index.ts`
- Settings-driven behavior:
  - `AppSettingsProvider` (`lib/context/app-settings-context.tsx`) hydrates runtime config from `system_config`.
  - These settings drive policy numbering, auth/session behavior, formatting, file-size limits, and UI options.

## Key codebase conventions

- Use `@/` absolute imports (project-root alias from `vitest.config.ts`/`tsconfig`).
- Keep role enforcement in both places:
  - UI/menu/actions from `lib/permissions.ts`
  - API authorization from token claims + role checks (`requireAuth(...)` / role-gated handlers).
- For mutating API routes, apply `protect(req, ...)` early (rate limit + CSRF) before business logic.
- Prefer shared auth helpers (`lib/api/auth-middleware.ts`) over re-implementing token parsing/role checks in each route.
- Supabase schema is snake_case, but frontend types/hooks use camelCase where useful; `use-supabase-query` normalizes fields (e.g., `created_at -> createdAt`).
- Prefer service wrappers and hooks for data access (`lib/services/*`, `lib/hooks/*`) rather than ad-hoc queries in UI components.
- When generating policy numbers, follow the existing server pattern: use DB RPC (`increment_policy_counter`) for atomic increments; avoid read-then-write counters.
- Settings keys in code must match persisted `system_config` keys exactly (see `AppSettings` comments and `settings` flows).
- Test conventions:
  - Vitest files are under `tests/**/*.test.{ts,tsx}`.
  - Shared test setup/mocks live in `tests/setup.ts`.
