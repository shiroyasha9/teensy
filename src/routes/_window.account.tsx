import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/account")({
	head: () =>
		pageHead({
			title: "Your account - Teensy",
			description: "How you sign in to Teensy, and what your links did.",
		}),
});
