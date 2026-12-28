import { waitUntil } from "@vercel/functions";
import { and, eq, isNull, sql } from "drizzle-orm";
import { isbot } from "isbot";
import { atSite } from "@/domains/site.server";
import type { Db } from "@/server/db";
import { expiredTeensy, teensy, visit } from "@/server/db/schema";
import { cardPage, drawsPreview, toCard } from "./card.server";
import type { Card } from "./links.server";
import { safeDestination, withQuery } from "./rules";

type Resolved =
	| { kind: "open"; id: number; url: string; card: Card | null }
	| { kind: "locked"; card: Card | null }
	| { kind: "expired" | "missing" | "blocked" };

export const live = (slug: string) =>
	and(eq(teensy.slug, slug), isNull(teensy.deletedAt));

/** Finds where an alias of a site goes. Never returns the destination of a link that has a password. */
export async function resolveAlias(
	db: Db,
	slug: string,
	site: string | null,
): Promise<Resolved> {
	// Postgres refuses a query with this character in it.
	if (slug.includes("\0")) {
		return { kind: "missing" };
	}
	const [link] = await db
		.select({
			id: teensy.id,
			url: teensy.url,
			expiresAt: teensy.expiresAt,
			fallbackUrl: teensy.fallbackUrl,
			cardTitle: teensy.cardTitle,
			cardText: teensy.cardText,
			cardPicture: teensy.cardPicture,
			locked: sql<boolean>`coalesce(${teensy.passwordHash}, nullif(${teensy.password}, '')) is not null`,
		})
		.from(teensy)
		.where(and(live(slug), atSite(db, site)))
		.limit(1);
	if (!link) {
		// The old app had no other domains.
		if (site !== null) {
			return { kind: "missing" };
		}
		const [old] = await db
			.select({ id: expiredTeensy.id })
			.from(expiredTeensy)
			.where(eq(expiredTeensy.slug, slug))
			.limit(1);
		return { kind: old ? "expired" : "missing" };
	}
	if (link.expiresAt && link.expiresAt <= new Date()) {
		// The password and the card belong to the first address.
		const next = link.fallbackUrl && safeDestination(link.fallbackUrl);
		return next
			? { kind: "open", id: link.id, url: next, card: null }
			: { kind: "expired" };
	}
	if (link.locked) {
		return { kind: "locked", card: toCard(link) };
	}
	const url = safeDestination(link.url);
	return url
		? { kind: "open", id: link.id, url, card: toCard(link) }
		: { kind: "blocked" };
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
export async function openLink(db: Db, request: Request, site: string | null) {
	const slug = slugOf(request.url);
	const found = await resolveAlias(db, slug, site);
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
	const userAgent = request.headers.get("user-agent");
	if (request.method !== "HEAD") {
		waitUntil(
			recordVisit(db, found.id, userAgent).catch((error) =>
				console.error("visit not saved", error),
			),
		);
	}
	const { host, search } = new URL(request.url);
	const url = withQuery(found.url, search);
	return found.card && drawsPreview(userAgent)
		? cardPage(found.card, `${host}/${slug}`, url)
		: redirectTo(url);
}
