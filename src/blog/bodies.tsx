import { Link } from "@tanstack/react-router";
import type { MDXContent } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";

const files = import.meta.glob<MDXContent>("./releases/*.mdx", {
	eager: true,
	import: "default",
});

/** A release links to the one before it, which opens in the same window. */
const Anchor = ({ href = "", children }: ComponentProps<"a">) =>
	href.startsWith("/") ? (
		<Link to={href}>{children}</Link>
	) : (
		<a href={href} target="_blank" rel="noopener noreferrer">
			{children}
		</a>
	);

/** The text of each release, by version. */
export const bodies: Record<string, ReactNode> = Object.fromEntries(
	Object.entries(files).map(([path, Body]) => [
		path.replace(/^.*\/|\.mdx$/g, ""),
		<Body key={path} components={{ a: Anchor }} />,
	]),
);
