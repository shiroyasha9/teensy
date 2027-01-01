# Teensy

URL shortener at teensy.tech, built with TanStack Start, Drizzle, Better Auth and Tailwind 4. A push to `master` deploys to production through Vercel, and a push to any other branch makes a preview with its own sample database.

## Run it

1. `bun install`
2. `bun run db:dev` starts a throwaway Postgres in `.data` with sample links. Keep it running.
3. `bun run dev`, then open http://localhost:3000.

No `.env` is needed. Without Google keys, "Sign in with Google" signs in as the sample person, and a username with a password makes more accounts. The locked sample links open with the password `teensy`.

## Check your work

`bun run validate` lints and formats (Oxlint, Oxfmt), type checks (tsrs, a Rust port of TypeScript 7) and tests. Then run `bun run build`: some errors show up only there.

The tests in `src/links/` run the real SQL and the files in `drizzle/` on an in-memory Postgres. Add a case there when you change how links open, save or delete.

## Where things are

- `src/server.ts` answers short links before React loads. Keep its imports small: they decide how fast a cold redirect is.
- `src/routes/$.tsx` handles every other address: the password, expired and not found pages, and addresses of the old app.
- `src/links/` holds the rules, queries and server functions for links. `card.server.ts` there answers the bots that draw a preview in a chat, for a link that has its own title, text or picture. Everyone else gets the plain redirect. `picture.server.ts` serves the pictures of those cards, also before the app loads.
- `src/domains/` lets people put links on a domain of their own. `site.server.ts` tells which domain a request came in on, and `dns.server.ts` talks to Vercel and looks up DNS. Without `VERCEL_DOMAINS_TOKEN` the live app hides the feature. On a computer and on previews it accepts any domain at once, without a check.
- `src/window/` is the interface. `src/look/` is the theme, wallpaper, glass and snow. The pictures in `public/walls/` are frames of the shader in `silk.ts`, which moves from one to the next. A page opens on the `-start` picture, where the folds lie back by `BACK`, and they glide from there to the wallpaper itself. `--behind` in `styles.css` holds a tiny copy of each start picture, and `WALL_COLOR` in `look.ts` the colour of the top edge of the wallpaper itself: change all four together.
- A release note shows the wallpaper of its own cover (`wallpaperAt` in `look-provider.tsx`) without changing the visitor's choice. `ledge.tsx` is the snow that settles on the window.
- `src/routes/_window.tsx` keeps one window open at `/`, `/appearance` and the release notes, so moving between them loses nothing. `/appearance?look=` shows a look that someone shared, and changes the visitor's own only when they keep it.
- Every view has an address. `src/window/view.ts` turns an address into what the window shows and back, and `use-address.ts` keeps the two in step: call `jump()` before a change that the Back button should undo, all other changes replace the address. A `navigate` of the window itself needs `OVER` or `IN_PLACE`, any other one resets the view. A guest who opens a feature that needs an account sees what it does, from `pitch.tsx`, at the address the feature has after signing in. For a new page, add a route, a line in `PAGES` of `view.ts` and its name in `PAGES` of `rules.ts`.
- `src/server/auth.ts` is the sign-in. The live site has only Google. On a computer and on previews there is also a username with a password, to test with more accounts (`hasUsernames` in `env.ts`), and one account can have both. `ways-in.ts` adds and changes passwords. Teensy sends no email, so nobody can reset a forgotten password: connecting Google is the second way in. Adding a way in needs a sign-in from the last 10 minutes or the current password (`isFresh`), or whoever finds an open session could keep the account. Better Auth endpoints that go around our limits are in `disabledPaths`: check that list when you upgrade it.
- On a phone the same markup becomes loose pieces of glass on the bare wallpaper, and the right pane a sheet that follows the finger (`src/window/sheet.ts`). The server does not know the screen, so the first paint must come from `max-phone:` classes and the phone block in `styles.css`, not from `usePhone`.
- `pageHead` in `src/routes/-page-head.ts` gives each page its title, description and share data.
- `src/blog/` holds the release notes at `/blogs`. For a new release, add it on top of the list in `releases.ts` and its text as `releases/<version>.mdx`, with its drawings in `<version>.tsx`, their styles in `blog.css` and its pictures in `shots/`. The app then tells people who used an earlier version about it, once.

## Database

- To change the schema, edit `src/server/db/schema.ts` and run `bun run db:generate`. It writes SQL to `drizzle/` and does not connect.
- `db:studio` opens the local database. `db:migrate:live` and `db:studio:live` open the live one through `LIVE_DATABASE_URL`: show the owner the command and wait for a go before you run either.
- Each pushed branch gets its own Neon database. Before the build, `scripts/preview-db.ts` applies `drizzle/` to it and adds the sample links. "Sign in with Google" signs in as the sample person there too, so you can test everything on a preview except Google itself.
- Once a branch is pushed, add a new migration instead of editing its last one: the preview has already applied that one.
- The app refuses to start in development with a database that is not on this computer, and on a preview without `PREVIEW_DATABASE_URL`. Do not work around either.
- The live database has five early migrations that are not in `drizzle/`. Test any change to the migration history on a copy first.
- The live URL is a transaction pooler: no prepared statements and no session settings.

## Traps

- Aliases are case-sensitive, and some old ones break today's rules (`aliasProblem` in `rules.ts`). Both must keep working, so never lowercase or reject an existing alias.
- Real paths win over aliases. Add each new top-level route or public folder to `RESERVED` in `rules.ts`, or a link with that name stops working.
- Only `safeDestination` decides where a visitor is sent. Never redirect to a stored address without it.
- Never send a password, its hash or the destination of a locked link to the browser of anyone but its owner.
- An account made with a username has a made-up address that ends in `NO_ADDRESS`. Never store an address that someone typed without a check that it is theirs: it would block the Google sign-in of its real owner. Show people `handle`, not the address.
- Every query that changes a link must filter on its owner.
- A name can exist once on Teensy and once on each own domain. Look up a link by name only with `atSite`, and never serve a domain whose `verifiedAt` is empty: that would let anyone take over a domain that already points here. Two people can add the same domain. It belongs to the one whose TXT record is there, and moves only when the record of the other is gone.
- On someone's own domain only links work. No page of the app opens there, so no session can start on it.
- A deleted link keeps its row (`deletedAt`), so filter on it in every query. Only removing a domain deletes the rows of its links.
- `GlobalVisits`, `ExpiredTeensy` and `Teensy.password` belong to the old app. They stay until the owner drops them. Lock a link only through `lockWith`: it fills `password` with noise, because the old app opens any link where that column is empty.
- React Compiler is on, so write components without `useMemo`, `useCallback` or `memo`. It silently skips a component that breaks its rules. The `react/refs` and `react/immutability` lint errors are how you find out, so fix those instead of disabling them.
- `behind-glass.ts` stops the `scroll` events of elements and all `transitionrun` events at the window, because the glass library would redraw everything on each frame. Code that needs one of them will not hear it.
- The glass library redraws on each frame while a CSS animation runs on an element with glass inside, and does not notice `element.animate()`. So move glass with a CSS animation, as `src/window/glide.ts` does.
- `fall` in `snow.tsx` and `settle` in `ledge.tsx` go to the page as text and run before the app loads, so they cannot use anything from outside themselves.
- A `mask`, `filter`, `opacity` or `backdrop-filter` on an element cuts off the blur of all glass inside it.
- Glass inside glass only works when the outer one is a sibling layer (`<Glass />`), not a parent with a filter.
