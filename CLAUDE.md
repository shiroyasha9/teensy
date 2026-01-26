# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Teensy is a URL shortener web application built with Next.js 16, React 19, and TypeScript. Features include custom short links, WhatsApp integration (`/wa/<number>`), and multi-URL shortening.

## Commands

```bash
# Development
bun run dev              # Start dev server
bun run build            # Production build
bun run start            # Start production server

# Code Quality
bun run check            # Biome format + lint
bun run check:fix        # Auto-fix issues
bun run typecheck        # TypeScript type check
bun run validate         # check:fix + typecheck

# Database
bun run db:generate      # Generate Drizzle migrations
bun run db:migrate       # Run migrations
bun run db:studio        # Open Drizzle Studio
```

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19
- **API**: tRPC v11 with React Query
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Better Auth with Google OAuth
- **Styling**: Tailwind CSS v4 + shadcn/ui (new-york style)
- **State**: Jotai
- **Validation**: Zod + drizzle-zod
- **Linting**: Biome (formatter + linter)
- **Git Hooks**: Lefthook (pre-commit: biome, pre-push: typecheck)

## Architecture

```
src/
├── app/                  # Next.js App Router pages
│   ├── api/              # API routes (tRPC endpoint)
│   ├── (auth)/           # Auth pages (grouped)
│   └── teensies/         # Teensies management
├── components/
│   ├── ui/               # shadcn/ui components
│   └── [feature]/        # Feature-specific components
├── server/
│   ├── api/
│   │   ├── trpc.ts       # tRPC initialization
│   │   ├── root.ts       # Router aggregation
│   │   └── routers/      # tRPC routers (teensyRouter)
│   └── db/
│       ├── schema.ts     # Drizzle schema
│       └── relations.ts  # Drizzle relations
├── trpc/                 # tRPC client (react.tsx, server.ts)
├── lib/                  # Auth utilities
├── store/                # Jotai atoms
├── utils/                # Utility functions
└── env.js                # Environment validation
```

## Key Patterns

- **Path alias**: `@/*` maps to `./src/*`
- **tRPC**: Server caller at `src/trpc/server.ts`, React client at `src/trpc/react.tsx`
- **DB queries**: Use Drizzle ORM with schema from `src/server/db/schema.ts`
- **UI components**: Add via `bunx shadcn@latest add <component>`
- **Tailwind v4**: Theme defined in `src/styles/globals.css` using `@theme` directive

## Environment Variables

Required in `.env` (see `.env.example`):
- `DATABASE_URL` - PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Auth secret
- `GOOGLE_ID` / `GOOGLE_SECRET` - Google OAuth credentials
- `NEXT_PUBLIC_SITE_URL` - Public site URL
