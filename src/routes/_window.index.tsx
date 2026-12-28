import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead, SITE } from "./-page-head";

const text = (value: unknown) =>
	// The router reads ?new=123 and ?new=true as a number and a boolean.
	["string", "number", "boolean"].includes(typeof value)
		? String(value)
		: undefined;

type Search = { new?: string; error?: string; phoneNumber?: string };

export const Route = createFileRoute("/_window/")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		/** The name for a new link, from the page of a link that does not exist. */
		new: text(search.new),
		/** Set by the sign-in when Google or the person said no. */
		error: text(search.error),
		phoneNumber: text(search.phoneNumber),
	}),
	beforeLoad: ({ search }) => {
		const phone = search.phoneNumber?.replace(/\D/g, "");
		if (phone) {
			throw redirect({ href: `https://wa.me/${phone}` });
		}
	},
	head: () => ({
		...pageHead({
			title: "Teensy - Free link shortener",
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
	component: () => null,
});
