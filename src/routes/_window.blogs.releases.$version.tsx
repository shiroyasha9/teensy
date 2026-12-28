import { createFileRoute, redirect } from "@tanstack/react-router";
import { ReleaseNote } from "@/blog/release-note";
import { findRelease } from "@/blog/releases";
import { pageHead } from "./-page-head";

export const Route = createFileRoute("/_window/blogs/releases/$version")({
	beforeLoad: ({ params }) => {
		if (!findRelease(params.version)) {
			throw redirect({ to: "/blogs" });
		}
	},
	head: ({ params: { version } }) => {
		const release = findRelease(version);
		return pageHead({
			title: `What’s new in ${version} - Teensy`,
			description: `Release notes for Teensy ${version}: ${release?.subtitle}`,
			path: `/blogs/releases/${version}`,
			published: release?.date,
		});
	},
	component: Release,
});

function Release() {
	return <ReleaseNote version={Route.useParams().version} />;
}
