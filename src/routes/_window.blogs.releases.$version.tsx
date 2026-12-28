import { createFileRoute, redirect } from "@tanstack/react-router";
import { ReleaseNote } from "@/blog/release-note";
import { findRelease } from "@/blog/releases";

export const Route = createFileRoute("/_window/blogs/releases/$version")({
	beforeLoad: ({ params }) => {
		if (!findRelease(params.version)) {
			throw redirect({ to: "/blogs" });
		}
	},
	head: ({ params }) => ({
		meta: [
			{ title: `Teensy ${params.version}: Release Notes` },
			{ name: "description", content: findRelease(params.version)?.subtitle },
		],
	}),
	component: Release,
});

function Release() {
	return <ReleaseNote version={Route.useParams().version} />;
}
