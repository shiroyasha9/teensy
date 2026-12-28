export const THEMES = { dark: "Dark", light: "Light" } as const;
export const FROSTS = {
	clear: "Clear",
	soft: "Soft",
	frosted: "Frosted",
} as const;
export const WALLPAPERS = {
	dusk: "Dusk",
	ember: "Ember",
	lagoon: "Lagoon",
	mist: "Mist",
} as const;

export type Theme = keyof typeof THEMES;
export type Frost = keyof typeof FROSTS;
export type Wallpaper = keyof typeof WALLPAPERS;

/** What someone picked. No wallpaper means the one that belongs to the theme. */
export type Look = { theme: Theme; frost: Frost; wallpaper: Wallpaper | null };

export const LOOK_COOKIE = "look";

const oneOf = <T extends string>(set: Record<T, string>, value?: string) =>
	value && Object.hasOwn(set, value) ? (value as T) : undefined;

export function readLook(cookie = ""): Look {
	const [theme, frost, wallpaper] = cookie.split(".");
	return {
		theme: oneOf(THEMES, theme) ?? "dark",
		frost: oneOf(FROSTS, frost) ?? "soft",
		wallpaper: oneOf(WALLPAPERS, wallpaper) ?? null,
	};
}

export const writeLook = ({ theme, frost, wallpaper }: Look) =>
	[theme, frost, wallpaper ?? ""].join(".");

export const wallpaperOf = ({ theme, wallpaper }: Look): Wallpaper =>
	wallpaper ?? (theme === "dark" ? "dusk" : "mist");

export const wallpaperUrl = (name: Wallpaper, soft = false) =>
	`/walls/${name}${soft ? "-soft" : ""}.jpg`;
