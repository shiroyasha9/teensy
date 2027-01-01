import {
	and,
	count,
	desc,
	eq,
	gte,
	inArray,
	isNull,
	lt,
	lte,
	type SQL,
	sql,
} from "drizzle-orm";
import { nanoid } from "nanoid";
import { proven } from "@/domains/site.server";
import type { Db } from "@/server/db";
import { users } from "@/server/db/auth-schema";
import {
	domain,
	expiredTeensy,
	picture,
	teensy,
	visit,
} from "@/server/db/schema";
import { toCard } from "./card.server";
import { lockWith } from "./lock.server";
import {
	aliasProblem,
	DAY,
	HOUR,
	loopProblem,
	MAX_PICTURE,
	MAX_PICTURES,
	newAlias,
	urlProblem,
} from "./rules";
import { live } from "./visit.server";

const DAYS_SHOWN = 30;

/** What chats show of a link. `picture` is an id. */
export type Card = { title: string; text: string; picture: string | null };

// Goes to the browser: only say that there is a password, never what it is.
export type Link = {
	id: number;
	alias: string;
	url: string;
	createdAt: number;
	expiresAt: number | null;
	locked: boolean;
	/** Null on Teensy's own address. */
	domain: string | null;
	/** Where it sends people once it has expired. */
	fallback: string | null;
	card: Card | null;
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
		| "fallbackUrl"
		| "cardTitle"
		| "cardText"
		| "cardPicture"
	>,
	domainName: string | null,
	total = 0,
	days: number[] = Array(DAYS_SHOWN).fill(0),
): Link => ({
	id: row.id,
	alias: row.slug,
	url: row.url,
	createdAt: row.createdAt.getTime(),
	expiresAt: row.expiresAt?.getTime() ?? null,
	locked: !!row.password || row.passwordHash !== null,
	domain: domainName,
	fallback: row.fallbackUrl,
	card: toCard(row),
	total,
	days,
});

const mine = (ownerId: string) =>
	and(eq(teensy.ownerId, ownerId), isNull(teensy.deletedAt));

const unclaimed = (ids: number[]) =>
	and(
		inArray(teensy.id, ids),
		isNull(teensy.ownerId),
		isNull(teensy.deletedAt),
	);

export async function listLinks(db: Db, ownerId: string, timeZone: string) {
	const day = sql<number>`((now() at time zone ${timeZone})::date - (${visit.createdAt} at time zone ${timeZone})::date)`;
	const people = and(mine(ownerId), eq(visit.bot, false));
	const [rows, totals, recent] = await Promise.all([
		db
			.select({ link: teensy, domainName: domain.name })
			.from(teensy)
			.leftJoin(domain, eq(teensy.domainId, domain.id))
			.where(mine(ownerId))
			.orderBy(desc(teensy.id)),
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
		rows.map(({ link, domainName }) => [
			link.id,
			toLink(link, domainName, totalOf.get(link.id)),
		]),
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
	fallback?: string;
	domain?: string | null;
	card?: CardChange;
};

/** `picture` is a JPEG in base64. Left out it stays as it is, and null removes it. */
export type CardChange = {
	title: string;
	text: string;
	picture?: string | null;
};

/** The bytes of a new picture, or null when it is not a JPEG that fits. */
function readPicture(base64: string) {
	const data = Buffer.from(base64, "base64");
	const isJpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
	return isJpeg && data.length <= MAX_PICTURE ? data : null;
}

const cardProblem = (card: CardChange | null | undefined) =>
	card?.picture && !readPicture(card.picture)
		? "Teensy can’t use that picture. Try another one"
		: "";

const NO_ROOM = no(
	`You can use your own picture on ${MAX_PICTURES} links. Remove one first`,
);

/** Whether this person can add more pictures. Throws away those of links that were deleted a while ago. */
async function hasRoom(db: Db, ownerId: string, more: number) {
	if (!more) {
		return true;
	}
	const theirs = (...also: SQL[]) =>
		inArray(
			picture.teensyId,
			db
				.select({ id: teensy.id })
				.from(teensy)
				.where(and(eq(teensy.ownerId, ownerId), ...also)),
		);
	await db
		.delete(picture)
		.where(theirs(lt(teensy.deletedAt, new Date(Date.now() - DAY))));
	return (await db.$count(picture, theirs())) + more <= MAX_PICTURES;
}

/** The columns of a card, and the row of its new picture. */
function cardRows(card: CardChange) {
	const data = card.picture ? readPicture(card.picture) : null;
	const id = data && nanoid();
	return {
		columns: {
			cardTitle: card.title || null,
			cardText: card.text || null,
			...(card.picture === undefined ? {} : { cardPicture: id }),
		},
		picture: data && id ? { id, data } : null,
	};
}

/** The id of a domain that this person can use, null for Teensy's own, or undefined when it is not theirs. */
async function domainIdOf(
	db: Db,
	ownerId: string | null,
	name: string | null | undefined,
) {
	if (!name) {
		return null;
	}
	if (!ownerId) {
		return undefined;
	}
	const [row] = await db
		.select({ id: domain.id })
		.from(domain)
		.where(and(proven(name), eq(domain.ownerId, ownerId)))
		.limit(1);
	return row?.id;
}
const NOT_YOURS = no("That domain is not in your account");

const expiry = (hours?: number) =>
	hours ? new Date(Date.now() + hours * HOUR) : null;

export async function createLinks(
	db: Db,
	input: { links: NewLink[]; ownerId: string | null; host: string },
): Promise<Outcome<Link[]>> {
	for (const { url, alias, fallback, card, domain: name } of input.links) {
		const problem =
			urlProblem(url, input.host) ||
			(alias === undefined ? "" : aliasProblem(alias, !!name)) ||
			(fallback ? urlProblem(fallback, input.host) : "") ||
			loopProblem(url, name) ||
			loopProblem(fallback ?? "", name) ||
			cardProblem(card);
		if (problem) {
			return no(problem);
		}
		if (card && !input.ownerId) {
			return no("Sign in to choose what chats show");
		}
	}
	const domainIds = await Promise.all(
		input.links.map((l) => domainIdOf(db, input.ownerId, l.domain)),
	);
	if (domainIds.includes(undefined)) {
		return NOT_YOURS;
	}
	const pictures = input.links.filter((l) => l.card?.picture).length;
	if (input.ownerId && !(await hasRoom(db, input.ownerId, pictures))) {
		return NO_ROOM;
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
				const card = link.card && cardRows(link.card);
				const row = await insertOne(tx, {
					slug: link.alias,
					url: link.url,
					ownerId: input.ownerId,
					...locks[i],
					expiresAt: expiry(link.expiresInHours),
					fallbackUrl: link.expiresInHours ? link.fallback : null,
					domainId: domainIds[i],
					...card?.columns,
				});
				if (!row) {
					throw new AliasTaken(link.alias ?? "");
				}
				if (card?.picture) {
					await tx
						.insert(picture)
						.values({ ...card.picture, teensyId: row.id });
				}
				made.push(toLink(row, link.domain ?? null));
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
		if (values.slug) {
			await freeExpired(tx, slug, values.domainId ?? null);
		}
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

const liveOn = (slug: string, domainId: number | null) =>
	and(
		live(slug),
		domainId === null ? isNull(teensy.domainId) : eq(teensy.domainId, domainId),
	);

/** An expired link gives up its name, unless it still sends people somewhere. */
const freeExpired = (tx: Db, slug: string, domainId: number | null) =>
	tx
		.update(teensy)
		.set({ deletedAt: new Date() })
		.where(
			and(
				liveOn(slug, domainId),
				lte(teensy.expiresAt, new Date()),
				isNull(teensy.fallbackUrl),
			),
		);

const GONE = no("This link is no longer yours or was deleted");

export type LinkChange = {
	id: number;
	alias: string;
	url: string;
	// In all of these: undefined keeps it, null removes it.
	password?: string | null;
	expiresInHours?: number | null;
	fallback?: string | null;
	domain?: string | null;
	card?: CardChange | null;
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
	const domainId =
		input.domain === undefined
			? now.domainId
			: await domainIdOf(db, input.ownerId, input.domain);
	if (domainId === undefined) {
		return NOT_YOURS;
	}
	const moves = input.alias !== now.slug || domainId !== now.domainId;
	// Old names and addresses that break today's rules may stay, but not be newly typed.
	const problem =
		(moves ? aliasProblem(input.alias, domainId !== null) : "") ||
		(input.url === now.url ? "" : urlProblem(input.url, input.host)) ||
		(input.fallback ? urlProblem(input.fallback, input.host) : "") ||
		loopProblem(input.url, input.domain) ||
		loopProblem(input.fallback ?? "", input.domain) ||
		cardProblem(input.card);
	if (problem) {
		return no(problem);
	}
	// A link that has a picture only swaps it.
	const added = input.card?.picture && !now.cardPicture ? 1 : 0;
	if (!(await hasRoom(db, input.ownerId, added))) {
		return NO_ROOM;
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
	const stays = ("expiresAt" in expires ? expires : now).expiresAt === null;
	const fallback =
		stays || input.fallback !== undefined
			? { fallbackUrl: stays ? null : input.fallback }
			: {};
	const card =
		input.card === undefined
			? null
			: cardRows(input.card ?? { title: "", text: "", picture: null });
	return db.transaction(async (tx) => {
		if (moves) {
			if (!(await isFree(tx, input.alias, domainId))) {
				return no(`${input.alias} is taken`);
			}
		}
		const [row] = await tx
			.update(teensy)
			.set({
				slug: input.alias,
				url: input.url,
				domainId,
				...password,
				...expires,
				...fallback,
				...card?.columns,
			})
			.where(own)
			.returning();
		if (!row) {
			return GONE;
		}
		if (card && "cardPicture" in card.columns) {
			await tx.delete(picture).where(eq(picture.teensyId, row.id));
			if (card.picture) {
				await tx.insert(picture).values({ ...card.picture, teensyId: row.id });
			}
		}
		const [at] = domainId
			? await tx
					.select({ name: domain.name })
					.from(domain)
					.where(eq(domain.id, domainId))
			: [];
		return { ok: true, value: toLink(row, at?.name ?? null) } as const;
	});
}

/** Takes the name from an expired link, then says whether anyone else holds it. */
async function isFree(tx: Db, slug: string, domainId: number | null) {
	await freeExpired(tx, slug, domainId);
	return (await tx.$count(teensy, liveOn(slug, domainId))) === 0;
}

/** The links of someone without an account. `ids` come from the cookie of their browser. */
export async function listGuestLinks(db: Db, ids: number[]) {
	const rows = await db
		.select()
		.from(teensy)
		.where(unclaimed(ids))
		.orderBy(desc(teensy.id));
	return rows.map((row) => toLink(row, null));
}

/** Gives links that were made without an account to the person who made them. */
export async function adoptLinks(db: Db, ownerId: string, ids: number[]) {
	const moved = await db
		.update(teensy)
		.set({ ownerId })
		.where(unclaimed(ids))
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
			if (!(await isFree(tx, row.slug, row.domainId))) {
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
