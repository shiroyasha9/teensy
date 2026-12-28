import { and, asc, eq, ne } from "drizzle-orm";
import { nanoid } from "nanoid";
import { no } from "@/links/links.server";
import { loopProblem, urlProblem } from "@/links/rules";
import type { Db } from "@/server/db";
import { users } from "@/server/db/auth-schema";
import { domain } from "@/server/db/schema";
import { connect, disconnect, readProofs, targetFor } from "./dns.server";
import {
	DOMAIN_LIMIT,
	domainProblem,
	type FoundRecord,
	type OwnDomain,
	readDomain,
	recordsFor,
} from "./rules";
import { proven } from "./site.server";

type Row = typeof domain.$inferSelect;

const toOwn = (row: Row): OwnDomain => ({
	id: row.id,
	name: row.name,
	proof: row.proof,
	target: row.target,
	verified: row.verifiedAt !== null,
	homeUrl: row.homeUrl,
});

const GONE = no("This domain is no longer in your account");

const mine = (ownerId: string, id: number) =>
	and(eq(domain.id, id), eq(domain.ownerId, ownerId));
const findMine = async (db: Db, ownerId: string, id: number) =>
	(await db.select().from(domain).where(mine(ownerId, id)).limit(1))[0];

/** Another account that has this domain now. */
const holderOf = async (db: Db, { name, id }: Row) =>
	(
		await db
			.select()
			.from(domain)
			.where(and(proven(name), ne(domain.id, id)))
			.limit(1)
	)[0];

export const listDomains = async (db: Db, ownerId: string) =>
	(
		await db
			.select()
			.from(domain)
			.where(eq(domain.ownerId, ownerId))
			.orderBy(asc(domain.id))
	).map(toOwn);

export async function addDomain(
	db: Db,
	{ ownerId, typed, host }: { ownerId: string; typed: string; host: string },
) {
	const name = readDomain(typed);
	const problem = domainProblem(name, host);
	if (!name || problem) {
		return no(problem);
	}
	const target = await targetFor(name);
	return db.transaction(async (tx) => {
		// One at a time for each person, or many at once would all fit under the limit.
		await tx
			.select({ id: users.id })
			.from(users)
			.where(eq(users.id, ownerId))
			.for("update");
		const has = await listDomains(tx, ownerId);
		if (has.some((d) => d.name === name)) {
			return no(`You already have ${name}`);
		}
		if (has.length >= DOMAIN_LIMIT) {
			return no(`You can have ${DOMAIN_LIMIT} domains`);
		}
		const [row] = await tx
			.insert(domain)
			.values({ name, ownerId, proof: `teensy=${nanoid()}`, target })
			.returning();
		return row ? ({ ok: true, value: toOwn(row) } as const) : GONE;
	});
}

const TAKEN = no(
	"Another account uses this domain. If it is yours, remove the old “teensy=” record from its DNS first",
);

/** Looks for the records of a domain, and starts to use it once they are all there. */
export async function checkDomain(
	db: Db,
	ownerId: string,
	id: number,
	read = readProofs,
) {
	const row = await findMine(db, ownerId, id);
	if (!row) {
		return GONE;
	}
	const { name } = row;
	const [points, proves] = recordsFor(row);
	const isProven = await read(name);
	const records: FoundRecord[] = [
		{ ...points, found: false },
		{ ...proves, found: isProven(row.proof) },
	];
	const waiting = {
		ok: true,
		value: { domain: toOwn(row), records },
	} as const;
	// Vercel only hears of a domain once someone has shown that it is theirs.
	if (!isProven(row.proof)) {
		return waiting;
	}
	const holder = await holderOf(db, row);
	if (holder && isProven(holder.proof)) {
		return TAKEN;
	}
	if (!row.connectedAt) {
		await db
			.update(domain)
			.set({ connectedAt: new Date() })
			.where(mine(ownerId, id));
	}
	const link = await connect(name).catch(() => null);
	if (!link) {
		return no("The check took too long. Try again");
	}
	if (!link.ok) {
		return no("Teensy can’t connect this domain right now. Try again later");
	}
	records[0] = { ...points, found: link.pointed };
	if (link.alsoNeeds) {
		records.push({ type: "TXT", ...link.alsoNeeds, found: false });
	}
	if (!link.pointed || row.verifiedAt) {
		return waiting;
	}
	try {
		return await db.transaction(async (tx) => {
			// The domain has changed hands: its old links stay with the old account and stop working.
			if (holder) {
				await tx
					.update(domain)
					.set({ verifiedAt: null })
					.where(eq(domain.id, holder.id));
			}
			const [done] = await tx
				.update(domain)
				.set({ verifiedAt: new Date() })
				.where(mine(ownerId, id))
				.returning();
			return done
				? ({ ok: true, value: { domain: toOwn(done), records } } as const)
				: GONE;
		});
	} catch (error) {
		// Someone else proved it in the same moment.
		if (await holderOf(db, row)) {
			return TAKEN;
		}
		throw error;
	}
}

export async function setHome(
	db: Db,
	{
		ownerId,
		id,
		url,
		host,
	}: { ownerId: string; id: number; url: string | null; host: string },
) {
	const now = await findMine(db, ownerId, id);
	if (!now) {
		return GONE;
	}
	const problem = url && (urlProblem(url, host) || loopProblem(url, now.name));
	if (problem) {
		return no(problem);
	}
	const [row] = await db
		.update(domain)
		.set({ homeUrl: url })
		.where(mine(ownerId, id))
		.returning();
	return row ? ({ ok: true, value: toOwn(row) } as const) : GONE;
}

/** Tells Vercel to stop, unless someone else has the domain by now. False when that did not work. */
const release = async (db: Db, row: Row) =>
	!row.connectedAt || !!(await holderOf(db, row)) || disconnect(row.name);

/** Its links go with it: without the domain nobody can open them. */
export async function removeDomain(db: Db, ownerId: string, id: number) {
	const row = await findMine(db, ownerId, id);
	if (!row) {
		return GONE;
	}
	if (!(await release(db, row))) {
		return no("Teensy can’t disconnect this domain right now. Try again later");
	}
	await db.delete(domain).where(mine(ownerId, id));
	return { ok: true, value: null } as const;
}

/** For an account that is about to go. */
export async function releaseAll(db: Db, ownerId: string) {
	const rows = await db
		.select()
		.from(domain)
		.where(eq(domain.ownerId, ownerId));
	const released = await Promise.all(rows.map((row) => release(db, row)));
	return released.every(Boolean);
}
