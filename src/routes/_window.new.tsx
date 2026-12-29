import { createFileRoute } from "@tanstack/react-router";
import { asText } from "@/window/view";
import { pageHead } from "./-page-head";

type Search = { name?: string };

export const Route = createFileRoute("/_window/new")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		/** What the link will be called, such as from the page of a link that does not exist. */
		name: asText(search.name),
	}),
	head: () =>
		pageHead({
			title: "New link - Teensy",
			description:
				"Make a short link. Choose its name, add a password or let it expire. Free, no account needed.",
			path: "/new",
		}),
});
