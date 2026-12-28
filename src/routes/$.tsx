import { createFileRoute } from "@tanstack/react-router";
import { setResponseStatus } from "@tanstack/react-start/server";
import {
	openLink,
	redirectTo,
	resolveAlias,
	slugOf,
} from "@/links/visit.server";
import { db } from "@/server/db";
import { host } from "@/server/env";
import { Visitor } from "@/window/visitor";

const STATUS = { locked: 200, missing: 404, expired: 410, blocked: 410 };

/** Where pages of the old app live now. */
function moved(slug: string, search: URLSearchParams) {
	const phone = slug.match(/^wa\/\+?(\d+)$/)?.[1] ?? search.get("phoneNumber");
	if (phone && /^wa(\/|$)/.test(slug)) {
		return `https://wa.me/${phone.replace(/\D/g, "")}`;
	}
	if (slug === "protected" && search.get("slug")) {
		return `/${encodeURIComponent(search.get("slug") ?? "")}`;
	}
	if (/^blogs(\/|$)/.test(slug)) {
		return "/blogs";
	}
	return /^(498|login|multiple|protected|success|teensies|wa)(\/|$)/.test(slug)
		? "/"
		: null;
}

export const Route = createFileRoute("/$")({
	server: {
		handlers: {
			GET: async ({ request, next }) => {
				const slug = slugOf(request.url);
				const found = await resolveAlias(db, slug);
				// server.ts has answered these already.
				if (found.kind === "open") {
					return (await openLink(db, request)) ?? undefined;
				}
				const { pathname, search, searchParams } = new URL(request.url);
				if (pathname.endsWith("/")) {
					return redirectTo(`/${pathname.replace(/^\/+|\/+$/g, "")}${search}`);
				}
				const to = found.kind === "missing" ? moved(slug, searchParams) : null;
				if (to) {
					return redirectTo(to);
				}
				setResponseStatus(STATUS[found.kind]);
				return next({
					context: {
						kind: found.kind,
						slug,
						host,
					},
				});
			},
		},
	},
	loader: ({ serverContext, params }) => ({
		kind: serverContext?.kind ?? "missing",
		slug: serverContext?.slug ?? params._splat ?? "",
		host: serverContext?.host ?? "teensy.tech",
	}),
	head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
	component: Page,
});

function Page() {
	return <Visitor {...Route.useLoaderData()} />;
}
