import { createContext, type ReactNode, use, useState } from "react";
import {
	LOOK_COOKIE,
	type Look,
	wallpaperOf,
	wallpaperUrl,
	writeLook,
} from "./look";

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
	const now = wallpaperOf(look);
	const [shown, setShown] = useState([now]);
	const change = (part: Partial<Look>) => {
		const next = { ...look, ...part };
		setLook(next);
		setShown((old) => [...new Set([...old, wallpaperOf(next)])]);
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
			<div aria-hidden="true" className="fixed inset-0">
				{shown.map((name) => (
					<img
						key={name}
						src={wallpaperUrl(name)}
						alt=""
						data-on={name === now}
						className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-300 ease-[ease] data-[on=true]:opacity-100"
					/>
				))}
			</div>
			{children}
		</LookContext>
	);
}
