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
import type { CSSProperties, ReactNode } from "react";
import { getLook } from "@/look/functions";
import {
	type Look,
	readLook,
	WALL_COLOR,
	wallpaperOf,
	wallpaperUrl,
} from "@/look/look";
import { LookProvider } from "@/look/look-provider";
import { Problem } from "@/window/visitor";
import { SITE } from "./-page-head";
import styles from "@/styles.css?url";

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
				content:
					"width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
			},
			{ title: "Teensy" },
			{ name: "application-name", content: "Teensy" },
			{ name: "apple-mobile-web-app-title", content: "Teensy" },
			// Or iPhones turn every number in the name of a link into a phone call.
			{ name: "format-detection", content: "telephone=no" },
			{
				name: "theme-color",
				content: WALL_COLOR[wallpaperOf(loaderData ?? readLook())],
			},
			{ property: "og:site_name", content: "Teensy" },
			{ property: "og:locale", content: "en_US" },
			{ property: "og:image", content: `${SITE}/teensy.jpg` },
			{ property: "og:image:type", content: "image/jpeg" },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{
				property: "og:image:alt",
				content:
					"Long links, pinched short: a yellow hand pinches a long link into teensy.tech/sale",
			},
			{ name: "twitter:card", content: "summary_large_image" },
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
			{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
			{ rel: "icon", href: "/icon-192x192.png", type: "image/png" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
			{
				rel: "alternate",
				type: "application/rss+xml",
				title: "Teensy release notes",
				href: "/blogs/rss.xml",
			},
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
			style={{ "--wall": WALL_COLOR[wallpaperOf(look)] } as CSSProperties}
			suppressHydrationWarning
		>
			<head>
				<HeadContent />
			</head>
			<body>
				<LookProvider initial={look}>{children}</LookProvider>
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
