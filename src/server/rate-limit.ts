import { waitUntil } from "@vercel/functions";
import { eq, lt, sql } from "drizzle-orm";
import type { Db } from "./db";
import { rateLimit } from "./db/schema";

const MINUTE = 60_000;

/** Counts a try for `key`. Returns how many are left in this window, or -1 when it is over the limit. */
export async function takeTry(
	db: Db,
	key: string,
	{ limit, minutes }: { limit: number; minutes: number },
	cost = 1,
) {
	const now = new Date();
	const resetAt = new Date(now.getTime() + minutes * MINUTE);
	const over = sql`${rateLimit.resetAt} < ${now.toISOString()}::timestamptz`;
	const [row] = await db
		.insert(rateLimit)
		.values({ key, count: cost, resetAt })
		.onConflictDoUpdate({
			target: rateLimit.key,
			set: {
				count: sql`case when ${over} then ${cost}::int else ${rateLimit.count} + ${cost}::int end`,
				resetAt: sql`case when ${over} then ${resetAt.toISOString()}::timestamptz else ${rateLimit.resetAt} end`,
			},
		})
		.returning({ count: rateLimit.count });
	const count = row?.count ?? cost;
	if (count === cost) {
		// Nobody has to wait for this, and the next one tries again.
		waitUntil(dropOldTries(db).catch(() => null));
	}
	return Math.max(-1, limit - count);
}

/** Undoes `takeTry` for a try that should not count. */
export const giveBack = (db: Db, key: string, cost = 1) =>
	db
		.update(rateLimit)
		.set({ count: sql`greatest(${rateLimit.count} - ${cost}::int, 0)` })
		.where(eq(rateLimit.key, key));

export const clearTries = (db: Db, key: string) =>
	db.delete(rateLimit).where(eq(rateLimit.key, key));

const dropOldTries = (db: Db) =>
	db.delete(rateLimit).where(lt(rateLimit.resetAt, new Date()));
