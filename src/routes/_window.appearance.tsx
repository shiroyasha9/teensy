import { createFileRoute } from "@tanstack/react-router";
import { LOOK_PATH } from "@/look/look";
import { pageHead } from "./-page-head";

type Search = { look?: string };

export const Route = createFileRoute("/_window/appearance")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		/** The look someone shared. `LookProvider` shows it. */
		look: typeof search.look === "string" ? search.look : undefined,
	}),
	head: () =>
		pageHead({
			title: "Appearance - Teensy",
			description:
				"Pick a theme, a wallpaper, how clear the glass is and when it snows. Then share your look with a link.",
			path: LOOK_PATH,
		}),
	// The window shows the settings itself.
	component: () => null,
});
