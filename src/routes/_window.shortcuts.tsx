import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/shortcuts")({
	head: () =>
		pageHead({
			title: "Keyboard shortcuts - Teensy",
			description: "Every key that does something in Teensy.",
			path: "/shortcuts",
		}),
});
