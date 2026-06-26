# AutoBiz AI

AutoBiz AI is a SaaS platform that lets businesses create, configure, and deploy AI-powered customer support assistants — capturing leads, answering FAQs, and serving customers 24/7.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, served at /api)
- `pnpm --filter @workspace/autobiz-ai run dev` — run the frontend (served at /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, shadcn/ui, wouter, TanStack Query, framer-motion
- API: Express 5, JWT auth (jsonwebtoken + bcryptjs)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/db/src/schema/` — Drizzle table definitions (users, businesses, assistants, faqs, chats, messages, leads)
- `lib/api-client-react/src/generated/` — generated React Query hooks (don't edit)
- `lib/api-zod/src/generated/` — generated Zod validators for server (don't edit)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/middlewares/auth.ts` — JWT middleware + signToken helper
- `artifacts/autobiz-ai/src/` — React frontend
- `artifacts/autobiz-ai/src/context/AuthContext.tsx` — JWT auth context

## Architecture decisions

- Contract-first OpenAPI spec drives both the server (Zod validators) and client (React Query hooks) — never handwrite types
- JWT stored in `localStorage` under key `autobiz_token`; `custom-fetch.ts` attaches it automatically to all API requests
- Rule-based AI response engine (no external LLM dependency) uses FAQs + business info to answer questions; replace `generateAIResponse` in `messages.ts` to add LLM
- Admin users are stored in the same `users` table with `role = 'admin'`; admin dashboard uses a separate `/admin/login` flow
- pgcrypto extension used for password hashing in seed SQL (bcryptjs used in runtime server code)

## Product

- **Landing page** — hero, features, pricing (Free/Pro), testimonials, contact
- **User auth** — register, login, forgot password (JWT-based)
- **Dashboard** — total chats, total leads, AI status, recent conversations, quick actions
- **Business Profile** — company name, description, industry, address, phone, email, website, logo URL
- **AI Assistant** — name, welcome message, business info, FAQ management (add/edit/delete)
- **Chat** — modern chat UI with typing indicator; AI responds using FAQs and business info
- **Chat History** — searchable list of all past sessions
- **Settings** — user account settings
- **Admin Panel** — user management (block/unblock), business/assistant lists, platform-wide analytics

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@autobiz.ai | admin123 |
| Demo User | demo@example.com | demo123 |

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `openapi.yaml`
- Always run `pnpm --filter @workspace/db run push` after changing schema files
- The `custom-fetch.ts` reads `autobiz_token` from localStorage — this file is in `lib/api-client-react/src/` (shared lib, not the frontend artifact)
- Passwords in dev are hashed with bcryptjs (runtime); seed SQL uses pgcrypto's `crypt()` — both are bcrypt-compatible
- To add LLM-powered AI responses: replace the `generateAIResponse` function in `artifacts/api-server/src/routes/messages.ts`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- Future features: WhatsApp integration (add webhook routes), voice AI (add TTS endpoint), email automation (SMTP + nodemailer), payments (Stripe routes + subscription table)
