export const SITE = "https://teensy.tech";

/** What search engines and shared links show of a page. The root route adds what is the same everywhere. */
export function pageHead({
	title,
	description,
	path,
	published,
}: {
	title: string;
	description: string;
	/** Without one the page is private, and search engines leave it out. */
	path?: string;
	/** The date of an article, such as "2025-12-04". */
	published?: string;
}) {
	const url = path && `${SITE}${path}`;
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:type", content: published ? "article" : "website" },
			...(published
				? [{ property: "article:published_time", content: published }]
				: []),
			url
				? { property: "og:url", content: url }
				: { name: "robots", content: "noindex" },
		],
		links: url ? [{ rel: "canonical", href: url }] : [],
	};
}
