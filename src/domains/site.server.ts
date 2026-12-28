import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/server/db";
import { domain, teensy } from "@/server/db/schema";
import { host, isProduction } from "@/server/env";

// Every short link loads this file, so keep its imports small.

const bare = (address = "") => address.replace(/:\d+$/, "");
const HOME = new Set(
	[
		host,
		process.env.VERCEL_URL,
		process.env.VERCEL_BRANCH_URL,
		process.env.VERCEL_PROJECT_PRODUCTION_URL,
		"localhost",
		"127.0.0.1",
	].map(bare),
);

const isHome = (name: string) =>
	HOME.has(name) ||
	HOME.has(name.replace(/^www\./, "")) ||
	name.endsWith(".vercel.app");

/** The name in the address of a request, or null when that is Teensy's own. */
export function siteOf(request: Request) {
	const hostname = new URL(request.url).hostname.replace(/\.$/, "");
	return isHome(hostname) ? null : hostname;
}

/** The row of whoever has a domain now. All the others only claim it. */
export const proven = (name: string) =>
	and(eq(domain.name, name), isNotNull(domain.verifiedAt));

/** The links of one site: Teensy itself (null), or a domain that someone proved is theirs. */
export const atSite = (db: Db, site: string | null) =>
	site === null
		? isNull(teensy.domainId)
		: inArray(
				teensy.domainId,
				db.select({ id: domain.id }).from(domain).where(proven(site)),
			);

/** The domain a request came in on, or undefined when nobody has added it. */
export async function findSite(db: Db, name: string) {
	const [found] = await db
		.select({ name: domain.name, homeUrl: domain.homeUrl })
		.from(domain)
		.where(proven(name))
		.limit(1);
	return found;
}

/** The same as `siteOf`, for a request that is not a plain redirect. */
export async function knownSite(db: Db, request: Request) {
	const site = siteOf(request);
	// server.ts has turned away the names it does not know. On a computer in development they are that computer.
	if (site === null || isProduction) {
		return site;
	}
	return (await findSite(db, site))?.name ?? null;
}
