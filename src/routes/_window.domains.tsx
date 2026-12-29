import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/domains")({
	validateSearch: (search: Record<string, unknown>): { open?: string } => ({
		/** The domain whose settings are open. Empty when someone closed them all. */
		open: typeof search.open === "string" ? search.open : undefined,
	}),
	head: () =>
		pageHead({
			title: "Your own domains - Teensy",
			description: "Make short links on an address that is yours.",
		}),
});
