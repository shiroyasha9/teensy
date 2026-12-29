import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/login")({
	head: () =>
		pageHead({
			title: "Sign in - Teensy",
			description:
				"Sign in to keep your links, change them and see how often they are opened.",
			path: "/login",
		}),
});
