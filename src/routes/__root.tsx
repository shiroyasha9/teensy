import font from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import type { ReactNode } from "react";
import { getLook } from "@/look/functions";
import { type Look, readLook, wallpaperOf, wallpaperUrl } from "@/look/look";
import { LookProvider } from "@/look/look-provider";
import { Toaster } from "@/ui/toast";
import { Problem } from "@/window/visitor";
import styles from "@/styles.css?url";

const TITLE = "Teensy";
const DESCRIPTION =
	"Long links, pinched short. Paste a link, give it a name, share it.";

export const Route = createRootRouteWithContext<{
	queryClient: QueryClient;
}>()({
	loader: () => getLook(),
	staleTime: Number.POSITIVE_INFINITY,
	head: ({ loaderData }) => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ title: TITLE },
			{ name: "description", content: DESCRIPTION },
			{ name: "theme-color", content: "#0c0a10" },
			{ property: "og:title", content: TITLE },
			{ property: "og:description", content: DESCRIPTION },
			{ property: "og:image", content: "https://teensy.tech/teensy.png" },
		],
		links: [
			{ rel: "stylesheet", href: styles },
			{
				rel: "preload",
				as: "font",
				type: "font/woff2",
				href: font,
				crossOrigin: "anonymous",
			},
			{ rel: "icon", href: "/favicon.ico" },
			{ rel: "apple-touch-icon", href: "/icon-192x192.png" },
			{ rel: "manifest", href: "/manifest.json" },
			...(loaderData
				? [false, true].map((soft) => ({
						rel: "preload",
						as: "image",
						href: wallpaperUrl(wallpaperOf(loaderData), soft),
					}))
				: []),
		],
	}),
	component: Root,
	errorComponent: Broken,
});

function Root() {
	return (
		<Page look={Route.useLoaderData()}>
			<Outlet />
		</Page>
	);
}

function Broken() {
	return (
		<Page look={readLook()}>
			<Problem />
		</Page>
	);
}

function Page({ look, children }: { look: Look; children: ReactNode }) {
	return (
		<html
			lang="en"
			data-theme={look.theme}
			data-frost={look.frost}
			data-wallpaper={wallpaperOf(look)}
			suppressHydrationWarning
		>
			<head>
				<HeadContent />
			</head>
			<body>
				<LookProvider initial={look}>
					{children}
					<Toaster />
				</LookProvider>
				<Scripts />
				{import.meta.env.PROD && (
					<>
						<Analytics />
						<SpeedInsights />
					</>
				)}
			</body>
		</html>
	);
}
