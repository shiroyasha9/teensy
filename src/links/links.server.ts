import {
	and,
	count,
	desc,
	eq,
	gte,
	inArray,
	isNull,
	lte,
	sql,
} from "drizzle-orm";
import type { Db } from "@/server/db";
import { users } from "@/server/db/auth-schema";
import { expiredTeensy, teensy, visit } from "@/server/db/schema";
import { lockWith } from "./lock.server";
import { aliasProblem, DAY, HOUR, newAlias, urlProblem } from "./rules";
import { live } from "./visit.server";

const DAYS_SHOWN = 30;

// Goes to the browser: only say that there is a password, never what it is.
export type Link = {
	id: number;
	alias: string;
	url: string;
	createdAt: number;
	expiresAt: number | null;
	locked: boolean;
	total: number;
	/** Oldest first, the last one is today. */
	days: number[];
};

type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

export const no = (message: string) => ({ ok: false, message }) as const;

type Row = typeof teensy.$inferSelect;
const toLink = (
	row: Pick<
		Row,
		| "id"
		| "slug"
		| "url"
		| "createdAt"
		| "expiresAt"
		| "password"
		| "passwordHash"
	>,
	total = 0,
	days: number[] = Array(DAYS_SHOWN).fill(0),
): Link => ({
	id: row.id,
	alias: row.slug,
	url: row.url,
	createdAt: row.createdAt.getTime(),
	expiresAt: row.expiresAt?.getTime() ?? null,
	locked: !!row.password || row.passwordHash !== null,
	total,
	days,
});

const mine = (ownerId: string) =>
	and(eq(teensy.ownerId, ownerId), isNull(teensy.deletedAt));

export async function listLinks(db: Db, ownerId: string, timeZone: string) {
	const day = sql<number>`((now() at time zone ${timeZone})::date - (${visit.createdAt} at time zone ${timeZone})::date)`;
	const people = and(mine(ownerId), eq(visit.bot, false));
	const [rows, totals, recent] = await Promise.all([
		db.select().from(teensy).where(mine(ownerId)).orderBy(desc(teensy.id)),
		db
			.select({ id: visit.teensyId, total: count() })
			.from(visit)
			.innerJoin(teensy, eq(visit.teensyId, teensy.id))
			.where(people)
			.groupBy(visit.teensyId),
		db
			.select({ id: visit.teensyId, ago: day.as("ago"), opens: count() })
			.from(visit)
			.innerJoin(teensy, eq(visit.teensyId, teensy.id))
			.where(
				and(
					people,
					gte(visit.createdAt, new Date(Date.now() - (DAYS_SHOWN + 1) * DAY)),
				),
			)
			.groupBy(visit.teensyId, sql`ago`),
	]);
	const totalOf = new Map(totals.map((t) => [t.id, t.total]));
	const links = new Map(
		rows.map((row) => [row.id, toLink(row, totalOf.get(row.id))]),
	);
	for (const { id, ago, opens } of recent) {
		const at = DAYS_SHOWN - 1 - ago;
		const days = links.get(id)?.days;
		if (days && at >= 0 && at < DAYS_SHOWN) {
			days[at] = opens;
		}
	}
	return [...links.values()];
}

export type NewLink = {
	url: string;
	alias?: string;
	password?: string;
	expiresInHours?: number;
};

const expiry = (hours?: number) =>
	hours ? new Date(Date.now() + hours * HOUR) : null;

export async function createLinks(
	db: Db,
	input: { links: NewLink[]; ownerId: string | null; host: string },
): Promise<Outcome<Link[]>> {
	for (const { url, alias } of input.links) {
		const badUrl = urlProblem(url, input.host);
		if (badUrl) {
			return no(badUrl);
		}
		const badAlias = alias === undefined ? "" : aliasProblem(alias);
		if (badAlias) {
			return no(badAlias);
		}
	}
	const locks = await Promise.all(
		input.links.map(async (l) =>
			l.password ? await lockWith(l.password) : null,
		),
	);
	try {
		return await db.transaction(async (tx) => {
			const made: Link[] = [];
			for (const [i, link] of input.links.entries()) {
				const row = await insertOne(tx, {
					slug: link.alias,
					url: link.url,
					ownerId: input.ownerId,
					...locks[i],
					expiresAt: expiry(link.expiresInHours),
				});
				if (!row) {
					throw new AliasTaken(link.alias ?? "");
				}
				made.push(toLink(row));
			}
			return { ok: true, value: made } as const;
		});
	} catch (error) {
		if (error instanceof AliasTaken) {
			return no(`${error.message} is taken`);
		}
		throw error;
	}
}

class AliasTaken extends Error {}

type Insert = Omit<typeof teensy.$inferInsert, "slug"> & { slug?: string };
async function insertOne(tx: Db, values: Insert) {
	const tries = values.slug === undefined ? 5 : 1;
	for (let i = 0; i < tries; i++) {
		const slug = values.slug ?? newAlias();
		await freeExpired(tx, slug);
		const [row] = await tx
			.insert(teensy)
			.values({ ...values, slug })
			.onConflictDoNothing()
			.returning();
		if (row) {
			return row;
		}
	}
	return null;
}

const freeExpired = (tx: Db, slug: string) =>
	tx
		.update(teensy)
		.set({ deletedAt: new Date() })
		.where(and(live(slug), lte(teensy.expiresAt, new Date())));

const GONE = no("This link is no longer yours or was deleted");

export type LinkChange = {
	id: number;
	alias: string;
	url: string;
	// In both: undefined keeps it, null removes it.
	password?: string | null;
	expiresInHours?: number | null;
};

export async function updateLink(
	db: Db,
	input: LinkChange & { ownerId: string; host: string },
): Promise<Outcome<Link>> {
	const own = and(eq(teensy.id, input.id), mine(input.ownerId));
	const [now] = await db.select().from(teensy).where(own).limit(1);
	if (!now) {
		return GONE;
	}
	// Old names and addresses that break today's rules may stay, but not be newly typed.
	const problem = input.alias === now.slug ? "" : aliasProblem(input.alias);
	if (problem) {
		return no(problem);
	}
	const badUrl = input.url === now.url ? "" : urlProblem(input.url, input.host);
	if (badUrl) {
		return no(badUrl);
	}
	const password =
		input.password === undefined
			? {}
			: input.password
				? await lockWith(input.password)
				: { password: null, passwordHash: null };
	const expires =
		input.expiresInHours === undefined
			? {}
			: { expiresAt: expiry(input.expiresInHours ?? undefined) };
	return db.transaction(async (tx) => {
		if (input.alias !== now.slug) {
			if (!(await isFree(tx, input.alias))) {
				return no(`${input.alias} is taken`);
			}
		}
		const [row] = await tx
			.update(teensy)
			.set({ slug: input.alias, url: input.url, ...password, ...expires })
			.where(own)
			.returning();
		return row ? ({ ok: true, value: toLink(row) } as const) : GONE;
	});
}

/** Takes the name from an expired link, then says whether anyone else holds it. */
async function isFree(tx: Db, slug: string) {
	await freeExpired(tx, slug);
	return (await tx.$count(teensy, live(slug))) === 0;
}

/** Gives links that were made without an account to the person who made them. */
export async function adoptLinks(db: Db, ownerId: string, ids: number[]) {
	const moved = await db
		.update(teensy)
		.set({ ownerId })
		.where(
			and(
				inArray(teensy.id, ids),
				isNull(teensy.ownerId),
				isNull(teensy.deletedAt),
			),
		)
		.returning({ id: teensy.id });
	return moved.length;
}

export async function deleteLinks(db: Db, ownerId: string, ids: number[]) {
	await db
		.update(teensy)
		.set({ deletedAt: new Date() })
		.where(and(inArray(teensy.id, ids), mine(ownerId)));
}

export async function restoreLink(
	db: Db,
	ownerId: string,
	id: number,
): Promise<Outcome<null>> {
	const own = and(eq(teensy.id, id), eq(teensy.ownerId, ownerId));
	const [row] = await db.select().from(teensy).where(own).limit(1);
	if (!row) {
		return no("This link can’t be brought back");
	}
	return db.transaction(async (tx) => {
		if (row.deletedAt) {
			if (!(await isFree(tx, row.slug))) {
				return no(`${row.slug} was taken in the meantime`);
			}
		}
		await tx.update(teensy).set({ deletedAt: null }).where(own);
		return { ok: true, value: null } as const;
	});
}

export const deleteAccount = (db: Db, userId: string) =>
	db.transaction(async (tx) => {
		await tx.delete(teensy).where(eq(teensy.ownerId, userId));
		await tx.delete(expiredTeensy).where(eq(expiredTeensy.ownerId, userId));
		await tx.delete(users).where(eq(users.id, userId));
	});
