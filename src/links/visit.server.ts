import { waitUntil } from "@vercel/functions";
import { and, eq, isNull, sql } from "drizzle-orm";
import { isbot } from "isbot";
import type { Db } from "@/server/db";
import { expiredTeensy, teensy, visit } from "@/server/db/schema";
import { safeDestination, withQuery } from "./rules";

type Resolved =
	| { kind: "open"; id: number; url: string }
	| { kind: "locked" | "expired" | "missing" | "blocked" };

export const live = (slug: string) =>
	and(eq(teensy.slug, slug), isNull(teensy.deletedAt));

/** Finds where an alias goes. Never returns the destination of a link that has a password. */
export async function resolveAlias(db: Db, slug: string): Promise<Resolved> {
	// Postgres refuses a query with this character in it.
	if (slug.includes("\0")) {
		return { kind: "missing" };
	}
	const [link] = await db
		.select({
			id: teensy.id,
			url: teensy.url,
			expiresAt: teensy.expiresAt,
			locked: sql<boolean>`coalesce(${teensy.passwordHash}, nullif(${teensy.password}, '')) is not null`,
		})
		.from(teensy)
		.where(live(slug))
		.limit(1);
	if (!link) {
		const [old] = await db
			.select({ id: expiredTeensy.id })
			.from(expiredTeensy)
			.where(eq(expiredTeensy.slug, slug))
			.limit(1);
		return { kind: old ? "expired" : "missing" };
	}
	if (link.expiresAt && link.expiresAt <= new Date()) {
		return { kind: "expired" };
	}
	if (link.locked) {
		return { kind: "locked" };
	}
	const url = safeDestination(link.url);
	return url ? { kind: "open", id: link.id, url } : { kind: "blocked" };
}

export const recordVisit = (
	db: Db,
	teensyId: number,
	userAgent: string | null,
) => db.insert(visit).values({ teensyId, bot: !userAgent || isbot(userAgent) });

export const slugOf = (url: string) => {
	const path = new URL(url).pathname.slice(1).replace(/\/+$/, "");
	try {
		return decodeURIComponent(path);
	} catch {
		return path;
	}
};

export const redirectTo = (location: string) =>
	new Response(null, {
		status: 307,
		headers: { location, "cache-control": "no-store" },
	});

/** Answers a short link that goes straight through. Everything else needs a page and gives null. */
export async function openLink(db: Db, request: Request) {
	const found = await resolveAlias(db, slugOf(request.url));
	if (found.kind !== "open") {
		return null;
	}
	// The browser guessing ahead is not a visit. After this answer it asks again for real.
	if (request.headers.get("sec-purpose")?.includes("prefetch")) {
		return new Response(null, {
			status: 503,
			headers: { "cache-control": "no-store" },
		});
	}
	if (request.method !== "HEAD") {
		waitUntil(
			recordVisit(db, found.id, request.headers.get("user-agent")).catch(
				(error) => console.error("visit not saved", error),
			),
		);
	}
	return redirectTo(withQuery(found.url, new URL(request.url).search));
}
