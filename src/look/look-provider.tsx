import { createContext, type ReactNode, use, useState } from "react";
import { LOOK_COOKIE, type Look, wallpaperOf, writeLook } from "./look";
import { Wallpaper } from "./wallpaper";

const LookContext = createContext<{
	look: Look;
	change: (part: Partial<Look>) => void;
} | null>(null);

export function useLook() {
	const value = use(LookContext);
	if (!value) {
		throw new Error("useLook needs a LookProvider");
	}
	return value;
}

const YEAR = 31_536_000;

/** Draws the wallpaper and shares the chosen look. The cookie lets the server send the right look with the page. */
export function LookProvider({
	initial,
	children,
}: {
	initial: Look;
	children: ReactNode;
}) {
	const [look, setLook] = useState(initial);
	const change = (part: Partial<Look>) => {
		const next = { ...look, ...part };
		setLook(next);
		Object.assign(document.documentElement.dataset, {
			theme: next.theme,
			frost: next.frost,
			wallpaper: wallpaperOf(next),
		});
		// oxlint-disable-next-line unicorn/no-document-cookie -- the Cookie Store API is missing in Firefox
		document.cookie = `${LOOK_COOKIE}=${writeLook(next)};path=/;max-age=${YEAR};samesite=lax`;
	};
	return (
		<LookContext value={{ look, change }}>
			<Wallpaper name={wallpaperOf(look)} />
			{children}
		</LookContext>
	);
}
