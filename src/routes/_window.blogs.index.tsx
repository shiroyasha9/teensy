import { createFileRoute } from "@tanstack/react-router";
import { LATEST } from "@/blog/latest";
import { ReleaseNote } from "@/blog/release-note";
import { noteSearch } from "@/blog/releases";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/blogs/")({
	validateSearch: noteSearch,
	head: () =>
		pageHead({
			title: "What’s new - Teensy",
			description:
				"What changed in each version of Teensy, the free link shortener.",
			path: "/blogs",
		}),
	component: () => <ReleaseNote version={LATEST} />,
});
