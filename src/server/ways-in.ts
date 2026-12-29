import { and, eq, isNull, ne } from "drizzle-orm";
import { no } from "@/links/links.server";
import type { auth } from "./auth";
import type { Db } from "./db";
import { accounts, sessions, users } from "./db/auth-schema";
import { takeTry } from "./rate-limit";
import { isFresh, passwordProblem, usernameProblem } from "./username";

const GUESSES = { limit: 10, minutes: 10 };

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

/** How someone can sign in to their account. */
export async function waysIn(db: Db, userId: string) {
	const rows = await db
		.select({ provider: accounts.providerId })
		.from(accounts)
		.where(eq(accounts.userId, userId));
	const has = (name: string) => rows.some((row) => row.provider === name);
	return { google: has("google"), password: has("credential") };
}

export const isTaken = async (db: Db, username: string) =>
	(await db.$count(users, eq(users.username, username.toLowerCase()))) > 0;

/** Adds a username and password to an account, or changes the password. Signs out every other device. */
export async function savePassword(
	db: Db,
	{ $context }: Pick<typeof auth, "$context">,
	found: Session,
	input: { username?: string; current?: string; password: string },
) {
	const { user, session } = found;
	const { internalAdapter, password: hasher } = await $context;
	const name = user.username ?? input.username?.trim() ?? "";
	const problem = usernameProblem(name) || passwordProblem(input.password);
	if (problem) {
		return no(problem);
	}
	const old = await internalAdapter.findCredentialAccount(user.id);
	if (!isFresh(session.createdAt.getTime())) {
		if (!old?.password) {
			return no("Sign in with Google again first");
		}
		if ((await takeTry(db, `password:${user.id}`, GUESSES)) < 0) {
			return no("Too many tries. Wait 10 minutes and try again");
		}
		const right = await hasher.verify({
			hash: old.password,
			password: input.current ?? "",
		});
		if (!right) {
			return no("That is not your current password");
		}
	}
	const hash = await hasher.hash(input.password);
	if (!user.username) {
		if (await isTaken(db, name)) {
			return no("That username is taken. Try another one");
		}
		await db
			.update(users)
			.set({ username: name.toLowerCase() })
			.where(and(eq(users.id, user.id), isNull(users.username)));
	}
	if (old) {
		await internalAdapter.updateAccount(old.id, { password: hash });
	} else {
		await internalAdapter.linkAccount({
			userId: user.id,
			providerId: "credential",
			accountId: user.id,
			password: hash,
		});
	}
	await db
		.delete(sessions)
		.where(and(eq(sessions.userId, user.id), ne(sessions.id, session.id)));
	return { ok: true as const };
}
