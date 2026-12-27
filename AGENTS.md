# Teensy

URL shortener at teensy.tech. A push to `master` deploys to production through Vercel.

A rebuild on TanStack Start is planned, with every library upgraded. Until it starts, keep changes to this Next.js app small, and ask before you upgrade a library here.

## Check your work

There are no tests. Run both of these:

- `bun run check:fix` formats and lints.
- `bun run typecheck` is the only type check. `next build` passes with type errors (`ignoreBuildErrors`).

In a fresh checkout, run `bun install` first. Without `node_modules`, the git hooks print a warning and let the commit through.

## Database

`DATABASE_URL` in `.env` is the live production database. The dev server writes to it: creating, editing or deleting a link, or opening an expired one, changes real rows.

- To change the schema, edit `src/server/db/schema.ts` and run `bun run db:generate`. It writes SQL to `drizzle/` and does not connect.
- `db:migrate`, `db:studio` and `drizzle-kit push` connect to the live database. Show the owner the command and wait for a go.
- The live database has five early migrations that are not in `drizzle/`. Test any change to the migration history on a copy first.

## Traps

- Short links resolve in `src/proxy.ts`, before any page renders. Add each new top-level route to its `matcher` and to `NOT_ALLOWED_SLUGS` in `src/constants/index.ts`, or a link with the same name hides the page. The matcher compares prefixes: `api` also stops the link `/apikeys` from working.
- Aliases are case-sensitive. Existing links differ only by capital letters, so never lowercase one.
- `protectedProcedure` checks only that the user is signed in. Call `enforceUserIsAuthorized` in every procedure that reads or changes one link.
- React Compiler is on, so write components without `useMemo`, `useCallback` or `memo`.
- `src/sw.ts` is unused: Serwist is commented out in `next.config.ts`.
