import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/signup")({
	head: () =>
		pageHead({
			title: "Create an account - Teensy",
			description:
				"A free account keeps your links, counts how often they are opened and lets you change them.",
			path: "/signup",
		}),
});
