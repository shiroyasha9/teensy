import { useLocation } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { releaseAt } from "@/blog/releases";
import {
	LOOK_COOKIE,
	LOOK_PATH,
	type Look,
	sharedLook,
	type Wallpaper,
	wallpaperOf,
	writeLook,
} from "./look";

const LookContext = createContext<{
	/** What the page shows. */
	look: Look;
	/** It came with the address, and is not the visitor's own until they keep it. */
	shared: boolean;
	/** What hangs behind the page now. */
	wallpaper: Wallpaper;
	/** Changes the visitor's own look. */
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
	const [own, setOwn] = useState(initial);
	const address = useLocation({
		select: ({ pathname, search }) =>
			pathname === LOOK_PATH ? (search as { look?: string }).look : undefined,
	});
	const shared = sharedLook(address);
	const look = shared ?? own;
	const wallpaper = useLocation({
		select: ({ pathname }) => wallpaperAt(pathname, look),
	});
	const change = (part: Partial<Look>) => {
		const next = { ...own, ...part };
		setOwn(next);
		// oxlint-disable-next-line unicorn/no-document-cookie -- the Cookie Store API is missing in Firefox
		document.cookie = `${LOOK_COOKIE}=${writeLook(next)};path=/;max-age=${YEAR};samesite=lax`;
	};
	return (
		<LookContext value={{ look, shared: !!shared, wallpaper, change }}>
			{children}
		</LookContext>
	);
}
