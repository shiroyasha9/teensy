import type { MDXContent } from "mdx/types";
import type { ReactNode } from "react";

const files = import.meta.glob<MDXContent>("./releases/*.mdx", {
	eager: true,
	import: "default",
});

/** The text of each release, by version. */
export const bodies: Record<string, ReactNode> = Object.fromEntries(
	Object.entries(files).map(([path, Body]) => [
		path.replace(/^.*\/|\.mdx$/g, ""),
		<Body key={path} />,
	]),
);
