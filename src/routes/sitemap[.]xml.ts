import { createFileRoute } from "@tanstack/react-router";
import { releasePath, releases } from "@/blog/releases";
import { LOOK_PATH } from "@/look/look";
import { SITE } from "./-page-head";

const entry = (path: string, changed: string) =>
	`<url><loc>${SITE}${path}</loc><lastmod>${changed}</lastmod></url>`;

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: () =>
				new Response(
					`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[
	entry("/", releases[0].date),
	entry(LOOK_PATH, releases[0].date),
	entry("/about", releases[0].date),
	entry("/blogs", releases[0].date),
	...releases.map((r) => entry(releasePath(r.version), r.date)),
].join("\n")}
</urlset>`,
					{
						headers: {
							"content-type": "application/xml",
							"cache-control": "public, max-age=3600",
						},
					},
				),
		},
	},
});
