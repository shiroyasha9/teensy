import { env } from "@/server/env";
import type { Card } from "./links.server";

// What fetches a page to draw its preview. Search engines are not here: they follow the redirect.
// Some apps have names like these in their own browser ("[Pinterest/iOS]", "LinkedInApp"), which are people.
const PREVIEWERS =
	/facebookexternalhit|facebot|whatsapp|slackbot|slack-imgproxy|twitterbot|discordbot|linkedinbot|telegrambot|skypeuripreview|pinterestbot|redditbot|vkshare|iframely|embedly|viber|mastodon|bluesky|cardyb|bitlybot|google-pagerenderer|snap url preview/i;

export const drawsPreview = (userAgent: string | null) =>
	!!userAgent && PREVIEWERS.test(userAgent);

export const pictureUrl = (id: string) =>
	new URL(`/api/pictures/${id}`, env.BETTER_AUTH_URL).href;

export const toCard = (row: {
	cardTitle: string | null;
	cardText: string | null;
	cardPicture: string | null;
}): Card | null =>
	row.cardTitle || row.cardText || row.cardPicture
		? {
				title: row.cardTitle ?? "",
				text: row.cardText ?? "",
				picture: row.cardPicture,
			}
		: null;

/** The head tags of a card. `address` stands in for a title that was left empty. */
export function cardTags({ title, text, picture }: Card, address: string) {
	const name = title || address;
	return [
		{ property: "og:title", content: name },
		{ property: "og:description", content: text },
		{ property: "og:site_name", content: address.split("/")[0] ?? "" },
		...(picture
			? [
					{ property: "og:image", content: pictureUrl(picture) },
					{ property: "og:image:type", content: "image/jpeg" },
					{ property: "og:image:width", content: "1200" },
					{ property: "og:image:height", content: "630" },
					{ property: "og:image:alt", content: name },
				]
			: []),
		{
			name: "twitter:card",
			content: picture ? "summary_large_image" : "summary",
		},
	].filter((tag) => tag.content);
}

const escape = (text: string) =>
	text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The page a chat gets in place of the redirect. A person who ends up here can click on. */
export function cardPage(card: Card, address: string, url: string) {
	const tags = cardTags(card, address).map(({ content, ...tag }) => {
		const [[kind, name] = []] = Object.entries(tag);
		return `<meta ${kind}="${name}" content="${escape(content)}">`;
	});
	const title = escape(card.title || address);
	return new Response(
		`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><meta name="robots" content="noindex">${tags.join("")}</head><body><h1>${title}</h1><p>${escape(card.text)}</p><a href="${escape(url)}" rel="nofollow">Open the link</a></body></html>`,
		{
			headers: {
				"content-type": "text/html; charset=utf-8",
				"cache-control": "no-store",
			},
		},
	);
}
