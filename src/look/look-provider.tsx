import { useLocation } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { releaseAt } from "@/blog/releases";
import {
	LOOK_COOKIE,
	type Look,
	type Wallpaper,
	wallpaperOf,
	writeLook,
} from "./look";

const LookContext = createContext<{
	look: Look;
	/** What hangs behind the page now. */
	wallpaper: Wallpaper;
	change: (part: Partial<Look>) => void;
} | null>(null);

export function useLook() {
	const value = use(LookContext);
	if (!value) {
		throw new Error("useLook needs a LookProvider");
	}
	return value;
}

/** A release note shows its own wallpaper, whatever someone picked. */
export const wallpaperAt = (pathname: string, look: Look) =>
	releaseAt(pathname)?.cover ?? wallpaperOf(look);

const YEAR = 31_536_000;

/** Shares the chosen look. The cookie lets the server send the right look with the page. */
export function LookProvider({
	initial,
	children,
}: {
	initial: Look;
	children: ReactNode;
}) {
	const [look, setLook] = useState(initial);
	const wallpaper = useLocation({
		select: ({ pathname }) => wallpaperAt(pathname, look),
	});
	const change = (part: Partial<Look>) => {
		const next = { ...look, ...part };
		setLook(next);
		// oxlint-disable-next-line unicorn/no-document-cookie -- the Cookie Store API is missing in Firefox
		document.cookie = `${LOOK_COOKIE}=${writeLook(next)};path=/;max-age=${YEAR};samesite=lax`;
	};
	return (
		<LookContext value={{ look, wallpaper, change }}>{children}</LookContext>
	);
}
