import { findSite, siteOf } from "@/domains/site.server";
import { PICTURES, servePicture } from "@/links/picture.server";
import { PAGES, safeDestination } from "@/links/rules";
import { openLink, redirectTo, slugOf } from "@/links/visit.server";
import { db } from "@/server/db";
import { env, isProduction } from "@/server/env";

const APP_PATHS = new RegExp(
	String.raw`^/($|api/|(${PAGES.join("|")})/?$|blogs/|sitemap\.xml$|_serverFn/|@|node_modules/|src/)`,
);

const notFound = () => new Response("Not found", { status: 404 });

// The router reads "/Blogs" and "/%62logs" as "/blogs" too.
const ANY_APP_PATH = new RegExp(APP_PATHS.source, "i");

/** On a domain that someone added there are only links: no sign-in, no window and no release notes. */
async function answerFor(site: string, request: Request) {
	const { pathname } = new URL(request.url);
	const found = await findSite(db, site);
	if (!found) {
		// On a computer in development, any other name is that computer.
		// Without the path: that name can belong to anyone on Teensy.
		return isProduction ? redirectTo(env.BETTER_AUTH_URL) : null;
	}
	if (pathname === "/") {
		return redirectTo(
			(found.homeUrl && safeDestination(found.homeUrl)) || env.BETTER_AUTH_URL,
		);
	}
	// The page that asks for a password sends it to a server function.
	return pathname.startsWith("/_serverFn/") ||
		!ANY_APP_PATH.test(`/${slugOf(request.url)}`)
		? null
		: notFound();
}

// Short links are answered here, before React, the router and the sign-in code are loaded.
async function answer(request: Request) {
	const site = siteOf(request);
	const { pathname } = new URL(request.url);
	const reads = /^(GET|HEAD)$/.test(request.method);
	if (reads && site === null && pathname.startsWith(PICTURES)) {
		return servePicture(db, pathname.slice(PICTURES.length));
	}
	if (reads && !APP_PATHS.test(pathname)) {
		const redirect = await openLink(db, request, site);
		if (redirect) {
			return redirect;
		}
	}
	const other = site === null ? null : await answerFor(site, request);
	if (other) {
		return other;
	}
	const app = await import("@tanstack/react-start/server-entry");
	return app.default.fetch(request);
}

export default {
	async fetch(request: Request) {
		try {
			return await answer(request);
		} catch (error) {
			console.error(error);
			return new Response("Teensy has a problem. Try again in a moment.", {
				status: 500,
				headers: { "cache-control": "no-store" },
			});
		}
	},
};
