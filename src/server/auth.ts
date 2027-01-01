import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
	APIError,
	createAuthEndpoint,
	createAuthMiddleware,
	getSessionFromCtx,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { username } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { nanoid } from "nanoid";
import { type Db, db } from "./db";
import { env, hasSamples, hasUsernames, isPreview } from "./env";
import { clearTries, giveBack, takeTry } from "./rate-limit";
import {
	isFresh,
	LONGEST_NAME,
	LONGEST_PASSWORD,
	NO_ADDRESS,
	SHORTEST_NAME,
	SHORTEST_PASSWORD,
	usernameProblem,
} from "./username";
import { visitorKey } from "./visitor";
import { isTaken, waysIn } from "./ways-in";

const SIGN_UPS = { limit: 10, minutes: 60 };
/** Most of these find that a name is taken. */
const SIGN_UP_TRIES = { limit: 60, minutes: 60 };
const PER_VISITOR = { limit: 30, minutes: 10 };
const PER_NAME = { limit: 10, minutes: 10 };
/** High, because anyone who knows a name could use these up to keep its owner out. */
const EVERYONE_PER_NAME = { limit: 100, minutes: 10 };

const tooMany = (message: string) =>
	new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_TRIES", message });

/** The counters of someone who signs in with a password, or null for any other request. */
function guessesOf(path: string | undefined, body: unknown, headers?: Headers) {
	if (path !== "/sign-in/username") {
		return null;
	}
	const { username: name } = (body ?? {}) as Record<string, unknown>;
	const who = String(name).toLowerCase().slice(0, 100);
	const visitor = visitorKey(headers ?? new Headers());
	return {
		visitor: `sign-in:${visitor}`,
		mine: `sign-in:${who}:${visitor}`,
		everyone: `sign-in-to:${who}`,
	};
}

/** Whoever connects their Google account can sign in from then on, so an old session is not enough. */
async function checkConnect(
	db: Db,
	found: Awaited<ReturnType<typeof getSessionFromCtx>>,
) {
	if (!found) {
		throw new APIError("UNAUTHORIZED");
	}
	if (!isFresh(new Date(found.session.createdAt).getTime())) {
		throw new APIError("FORBIDDEN", { code: "NOT_FRESH" });
	}
	if ((await waysIn(db, found.user.id)).google) {
		throw new APIError("BAD_REQUEST", { code: "ALREADY_CONNECTED" });
	}
}

/** Lets anyone in as the sample person, where Google does not know the address of the site. */
const sampleSignIn = {
	id: "sample",
	endpoints: {
		signInSample: createAuthEndpoint(
			"/sign-in/sample",
			{ method: "POST" },
			async (ctx) => {
				const { internalAdapter } = ctx.context;
				const user = await internalAdapter.findUserById("sample-user");
				if (!user) {
					throw new APIError("NOT_FOUND");
				}
				const session = await internalAdapter.createSession(user.id);
				await setSessionCookie(ctx, { session, user });
				return ctx.json({ ok: true });
			},
		),
	},
};

type Google = { clientId: string; clientSecret: string };

export const authFor = (
	db: Db,
	{
		google,
		sample,
		usernames,
	}: { google: Google | null; sample: boolean; usernames: boolean },
) =>
	betterAuth({
		baseURL: env.BETTER_AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(db, {
			provider: "pg",
			camelCase: true,
			usePlural: true,
		}),
		socialProviders: google ? { google } : {},
		// One deployment answers to the address of its branch and to its own.
		trustedOrigins: isPreview ? [`https://${process.env.VERCEL_URL}`] : [],
		emailAndPassword: {
			enabled: true,
			minPasswordLength: SHORTEST_PASSWORD,
			maxPasswordLength: LONGEST_PASSWORD,
		},
		account: {
			// Someone with a username has no address that could match the one of their Google account.
			// Only counts while signed in. A Google sign-in joins an account by itself only when the address is the same.
			accountLinking: { allowDifferentEmails: true },
		},
		advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
		// Nothing here uses these, and they would go around the limits below.
		disabledPaths: [
			...(usernames ? [] : ["/sign-in/username", "/sign-up/email"]),
			"/change-password",
			"/is-username-available",
			"/sign-in/email",
			"/unlink-account",
			"/update-user",
			"/verify-password",
		],
		databaseHooks: {
			session: {
				create: {
					// Better Auth would store them, and nothing here uses them.
					before: () =>
						Promise.resolve({ data: { ipAddress: null, userAgent: null } }),
				},
			},
		},
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (ctx.path === "/link-social") {
					await checkConnect(db, await getSessionFromCtx(ctx));
				}
				if (ctx.path === "/sign-up/email") {
					const { username, password } = ctx.body ?? {};
					const name = String(username ?? "");
					const problem = usernameProblem(name);
					if (problem) {
						throw new APIError("BAD_REQUEST", {
							code: "BAD_USERNAME",
							message: problem,
						});
					}
					const visitor = visitorKey(ctx.headers ?? new Headers());
					const over =
						(await takeTry(db, `sign-up-try:${visitor}`, SIGN_UP_TRIES)) < 0;
					if (!over && (await isTaken(db, name))) {
						throw new APIError("BAD_REQUEST", {
							code: "USERNAME_IS_ALREADY_TAKEN",
						});
					}
					if (over || (await takeTry(db, `sign-up:${visitor}`, SIGN_UPS)) < 0) {
						throw tooMany(
							"Too many new accounts were made from your network. Try again in an hour",
						);
					}
					// Nobody has checked the address in the request, and an account with someone
					// else's would keep them out of Google sign-in. So it never counts.
					return {
						context: {
							body: {
								name,
								username: name,
								password,
								email: `${nanoid().toLowerCase()}${NO_ADDRESS}`,
								// Not left out: then the one in the request would count.
								image: "",
							},
						},
					};
				}
				const keys = guessesOf(ctx.path, ctx.body, ctx.headers);
				if (!keys) {
					return;
				}
				// One after the other: someone over their own limit does not use up that of the name.
				const over =
					(await takeTry(db, keys.visitor, PER_VISITOR)) < 0 ||
					(await takeTry(db, keys.mine, PER_NAME)) < 0 ||
					(await takeTry(db, keys.everyone, EVERYONE_PER_NAME)) < 0;
				if (over) {
					throw tooMany("Too many tries. Wait 10 minutes and try again");
				}
			}),
			after: createAuthMiddleware(async (ctx) => {
				const keys =
					ctx.context.newSession && guessesOf(ctx.path, ctx.body, ctx.headers);
				if (keys) {
					await Promise.all([
						giveBack(db, keys.visitor),
						clearTries(db, keys.mine),
						giveBack(db, keys.everyone),
					]);
				}
			}),
		},
		plugins: [
			username({
				displayUsername: false,
				minUsernameLength: SHORTEST_NAME,
				maxUsernameLength: LONGEST_NAME,
				usernameValidator: (name) => !usernameProblem(name),
			}),
			...(sample ? [sampleSignIn] : []),
			tanstackStartCookies(),
		],
	});

export const auth = authFor(db, {
	google: env.GOOGLE_ID
		? { clientId: env.GOOGLE_ID, clientSecret: env.GOOGLE_SECRET }
		: null,
	sample: hasSamples,
	usernames: hasUsernames,
});
