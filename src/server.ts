import { openLink } from "@/links/visit.server";
import { db } from "@/server/db";

const APP_PATHS =
	/^\/($|api\/|blogs(\/|$)|sitemap\.xml$|_serverFn\/|@|node_modules\/|src\/)/;

// Short links are answered here, before React, the router and the sign-in code are loaded.
async function answer(request: Request) {
	if (
		/^(GET|HEAD)$/.test(request.method) &&
		!APP_PATHS.test(new URL(request.url).pathname)
	) {
		const redirect = await openLink(db, request);
		if (redirect) {
			return redirect;
		}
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
