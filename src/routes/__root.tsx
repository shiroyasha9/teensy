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
import { readLook, WALL_COLOR, wallpaperUrl } from "@/look/look";
import { LookProvider, useLook, wallpaperAt } from "@/look/look-provider";
import { Wallpaper } from "@/look/wallpaper";
import { Problem } from "@/window/visitor";
import { SITE } from "./-page-head";
import styles from "@/styles.css?url";

export const Route = createRootRouteWithContext<{
	queryClient: QueryClient;
}>()({
	loader: () => getLook(),
	staleTime: Number.POSITIVE_INFINITY,
	head: ({ loaderData, matches }) => ({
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
						href: wallpaperUrl(
							wallpaperAt(matches.at(-1)?.pathname ?? "", loaderData),
							soft,
						),
					}))
				: []),
		],
	}),
	component: Root,
	errorComponent: Broken,
});

function Root() {
	return (
		<LookProvider initial={Route.useLoaderData()}>
			<Page>
				<Outlet />
			</Page>
		</LookProvider>
	);
}

function Broken() {
	return (
		<LookProvider initial={readLook()}>
			<Page>
				<Problem />
			</Page>
		</LookProvider>
	);
}

function Page({ children }: { children: ReactNode }) {
	const { look, wallpaper } = useLook();
	const color = WALL_COLOR[wallpaper];
	return (
		<html
			lang="en"
			data-theme={look.theme}
			data-frost={look.frost}
			data-wallpaper={wallpaper}
			style={{ "--wall": color } as CSSProperties}
			suppressHydrationWarning
		>
			<head>
				<meta name="theme-color" content={color} />
				<HeadContent />
			</head>
			<body>
				<Wallpaper name={wallpaper} />
				{children}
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
