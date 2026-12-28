import { createFileRoute } from "@tanstack/react-router";
import { releasePath, releases } from "@/blog/releases";
import { SITE } from "./-page-head";

const escape = (text: string) =>
	text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const items = releases.map(({ version, subtitle, description, date }) => {
	const url = `${SITE}${releasePath(version)}`;
	return `<item>
<title>Teensy ${version}: ${escape(subtitle)}</title>
<link>${url}</link>
<guid>${url}</guid>
<description>${escape(description)}</description>
<pubDate>${new Date(date).toUTCString()}</pubDate>
</item>`;
});

export const Route = createFileRoute("/blogs/rss.xml")({
	server: {
		handlers: {
			GET: () =>
				new Response(
					`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Teensy release notes</title>
<link>${SITE}/blogs</link>
<atom:link href="${SITE}/blogs/rss.xml" rel="self" type="application/rss+xml" />
<description>What is new in Teensy, a free link shortener.</description>
<language>en</language>
${items.join("\n")}
</channel>
</rss>`,
					{
						headers: {
							"content-type": "application/rss+xml; charset=utf-8",
							"cache-control": "public, max-age=3600",
						},
					},
				),
		},
	},
});
