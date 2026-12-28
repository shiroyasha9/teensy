import { verifyPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { atSite } from "@/domains/site.server";
import type { Db } from "@/server/db";
import { teensy } from "@/server/db/schema";
import { clearTries, giveBack, takeTry } from "@/server/rate-limit";
import { lockWith } from "./lock.server";
import { safeDestination } from "./rules";
import { live, recordVisit } from "./visit.server";

const PER_VISITOR = { limit: 10, minutes: 10 };
const PER_LINK = { limit: 60, minutes: 10 };

type Unlocked =
	| { ok: true; url: string }
	| { ok: false; left: number }
	| { ok: false; left: 0; gone: true };

export async function unlockLink(
	db: Db,
	input: {
		slug: string;
		site: string | null;
		password: string;
		visitor: string;
		userAgent: string | null;
	},
): Promise<Unlocked> {
	const [link] = await db
		.select({
			id: teensy.id,
			url: teensy.url,
			expiresAt: teensy.expiresAt,
			password: teensy.password,
			passwordHash: teensy.passwordHash,
		})
		.from(teensy)
		.where(and(live(input.slug), atSite(db, input.site)))
		.limit(1);
	const url = link && safeDestination(link.url);
	if (!url || (link.expiresAt && link.expiresAt <= new Date())) {
		return { ok: false, left: 0, gone: true };
	}

	const mine = `unlock:${link.id}:${input.visitor}`;
	const everyone = `unlock:${link.id}`;
	const left = await takeTry(db, mine, PER_VISITOR);
	// A visitor over their own limit does not use up the tries of the others.
	const leftForLink = left < 0 ? -1 : await takeTry(db, everyone, PER_LINK);
	if (leftForLink < 0) {
		if (left >= 0) {
			await giveBack(db, mine);
		}
		return { ok: false, left: 0 };
	}

	const right = link.passwordHash
		? await verifyPassword({
				hash: link.passwordHash,
				password: input.password,
			})
		: !link.password || link.password === input.password;
	if (!right) {
		return { ok: false, left: Math.min(left, leftForLink) };
	}

	if (link.password && !link.passwordHash) {
		await db
			.update(teensy)
			.set(await lockWith(input.password))
			// The owner may have changed the password since it was read.
			.where(and(eq(teensy.id, link.id), eq(teensy.password, link.password)));
	}
	await Promise.all([
		clearTries(db, mine),
		giveBack(db, everyone),
		recordVisit(db, link.id, input.userAgent).catch((error) =>
			console.error("visit not saved", error),
		),
	]);
	return { ok: true, url };
}
