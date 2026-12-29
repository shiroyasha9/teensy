import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/about")({
	head: () =>
		pageHead({
			title: "About - Teensy",
			description:
				"What Teensy is, what it keeps about you, who made it, and its apps for Android and VS Code.",
			path: "/about",
		}),
});
