import { createFileRoute, redirect } from "@tanstack/react-router";
import { FILTERS } from "@/window/commands";
import { asText, type HomeSearch, homeSearch } from "@/window/view";
import { pageHead, SITE } from "./-page-head";

type Search = HomeSearch & { phoneNumber?: string };

/** So that a bookmark says what it opens. */
function titleOf({ link, edit, show, q }: Search) {
	if (link) {
		return `${edit ? "Edit " : ""}${link} - Teensy`;
	}
	const name = FILTERS.find((f) => f.show === show)?.name ?? q;
	return name ? `${name} - Teensy` : "Teensy - Free link shortener";
}

export const Route = createFileRoute("/_window/")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		...homeSearch(search),
		phoneNumber: asText(search.phoneNumber),
	}),
	beforeLoad: ({ search }) => {
		const phone = search.phoneNumber?.replace(/\D/g, "");
		if (phone) {
			throw redirect({ href: `https://wa.me/${phone}` });
		}
	},
	head: ({ match }) => ({
		...pageHead({
			title: titleOf(match.search),
			description:
				"Paste a long link and get a short one to share. You can choose its name, add a password, let it expire and see how often it is opened. Free, with no ads.",
			path: "/",
		}),
		scripts: [
			{
				// Tells Google what to call the site above its results.
				type: "application/ld+json",
				children: JSON.stringify({
					"@context": "https://schema.org",
					"@type": "WebSite",
					name: "Teensy",
					alternateName: "teensy.tech",
					url: `${SITE}/`,
				}),
			},
		],
	}),
	// The window shows everything there is at this address.
});
