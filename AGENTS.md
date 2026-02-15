# AGENTS.md

This repository is a Next.js (App Router) + TypeScript app with Tailwind CSS,
Convex, and Polymarket/Thirdweb integrations. Follow the instructions below when
working as an agent.

## Scope

- Applies to the entire repo unless a nested `AGENTS.md` is added.
- No Cursor or Copilot rules were found in `.cursor/`, `.cursorrules`, or
  `.github/copilot-instructions.md` at the time of writing.

## Build / Lint / Test Commands

### Install

- `npm install`

### Dev server

- `npm run dev` (Next.js dev server)

### Production build

- `npm run build`
- `npm run start` (runs built app)

### Lint

- `npm run lint` (ESLint with `eslint-config-next`)
- `npx eslint src/app/page.tsx` (lint a single file)
- `npx eslint "src/**/*.{ts,tsx}"` (lint a subset)

### Typecheck

- `npx tsc --noEmit` (uses `tsconfig.json`, strict mode)

### Tests

- No test runner or test files were found.
- If tests are added later, document single-test commands here.

## Repository Layout

- `src/app/` Next.js App Router pages, layouts, and API routes.
- `src/components/` UI components organized by feature.
- `src/hooks/` React hooks encapsulating Polymarket/Thirdweb flows.
- `src/providers/` Context providers for wallet, queries, and auth.
- `src/utils/` Non-React helpers (formatting, approvals, sessions).
- `src/constants/` API URLs, token addresses, UI constants.
- `convex/` Convex backend configuration and functions.

## Code Style Guidelines

### General TypeScript

- TypeScript `strict` is enabled; avoid `any` unless unavoidable.
- Prefer `type` aliases for simple shapes; use `interface` only when extending.
- Exported hooks/utilities should have explicit return types when unclear.
- Use `const` by default; use `let` only when reassignment is required.

### Imports

- Group imports in this order with blank lines between groups:
  1. React/Next built-ins (e.g., `react`, `next/*`).
  2. Third-party packages (e.g., `viem`, `thirdweb`).
  3. Internal aliases `@/`.
  4. Relative imports.
- Use `type` modifiers for type-only imports.
- Keep import paths stable; use `@/` aliases from `tsconfig.json`.

### React / Next.js

- Use functional components and hooks.
- Add the `"use client"` directive at the top of client components or hooks.
- Keep providers in `src/providers/` and expose via a single entry when possible.
- In API routes (`src/app/api/**/route.ts`), use `NextRequest`/`NextResponse`.

### Hooks

- Hooks live in `src/hooks/` and use the `useX` naming convention.
- Keep hook side effects in `useEffect` with complete dependency arrays.
- Return stable callbacks via `useCallback` and derived values via `useMemo`.

### State & Data Flow

- Prefer React Query for cached server state.
- Store session data via `src/utils/session.ts` and localStorage helpers.
- Keep provider state in `src/providers/` and expose via hooks.
- Avoid accessing browser-only APIs outside client components.

### Convex

- Convex server code lives in `convex/`; keep it server-only.
- Use providers in `src/providers/ConvexClientProvider.tsx` and `ConvexAuthProvider.tsx`.
- Regenerate Convex types as needed with `npx convex dev`.

### Accessibility

- Use semantic HTML elements before adding ARIA roles.
- Ensure interactive elements have focus styles and labels.

### Components

- Component files use PascalCase names (e.g., `SessionInfo.tsx`).
- Feature folders group related components (e.g., `Trading/OrderModal`).
- Keep props typed and prefer `type Props = { ... }`.

### Naming

- `camelCase` for variables and functions.
- `PascalCase` for React components and types.
- `UPPER_SNAKE_CASE` for constants and env key names.
- File names: `useSomething.ts` for hooks, `ComponentName.tsx` for UI.

### Formatting

- Use 2-space indentation and double quotes (per existing files).
- Semicolons are common in most files; match the local file style.
- Keep JSX props one per line when long or multi-attribute.
- Avoid long lines when it harms readability; wrap with Prettier defaults.

### Styling

- Tailwind CSS is the primary styling mechanism.
- Use the `cn` helper where it appears in the surrounding module:
  - `@/utils/classNames` in app/layout and general utilities.
  - `@/lib/utils` in shadcn-derived UI components.
- Prefer `className` over inline styles.

### Error Handling

- Wrap async flows in `try/catch` and log with context.
- Convert unknown errors to `Error` instances before storing.
- Avoid swallowing errors silently; surface them in state or console.

### Env & Secrets

- Client-safe env vars must use the `NEXT_PUBLIC_` prefix.
- Never commit `.env.local` or secrets; keep keys server-side.

### Data & APIs

- Validate API input early; handle missing params with clear errors.
- Keep contract addresses and API endpoints in `src/constants/`.

## Notes for Agents

- ESLint ignores `.next/`, `out/`, `build/`, and `next-env.d.ts`.
- There are no Cursor/Copilot rules to merge into this file.
- Prefer minimal, focused changes and follow existing patterns.
