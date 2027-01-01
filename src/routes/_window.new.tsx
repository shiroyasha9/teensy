import { createFileRoute } from "@tanstack/react-router";
import { newSearch } from "@/window/view";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/new")({
	validateSearch: newSearch,
	head: () =>
		pageHead({
			title: "New link - Teensy",
			description:
				"Make a short link. Choose its name, add a password or let it expire. Free, no account needed.",
			path: "/new",
		}),
});
