import { createFileRoute } from "@tanstack/react-router";
import { LATEST } from "@/blog/latest";
import { ReleaseNote } from "@/blog/release-note";

export const Route = createFileRoute("/_window/blogs/")({
	head: () => ({
		meta: [
			{ title: "What’s new in Teensy" },
			{
				name: "description",
				content: "Release notes for every version of Teensy.",
			},
		],
	}),
	component: () => <ReleaseNote version={LATEST} />,
});
