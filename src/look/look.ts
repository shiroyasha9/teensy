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

export const SNOW = {
	winter: "In winter",
	always: "Always",
	off: "Off",
} as const;

export type Theme = keyof typeof THEMES;
export type Frost = keyof typeof FROSTS;
export type Wallpaper = keyof typeof WALLPAPERS;

export type Snow = keyof typeof SNOW;

/** What someone picked. No wallpaper means the one that belongs to the theme. */
export type Look = {
	theme: Theme;
	frost: Frost;
	wallpaper: Wallpaper | null;
	snow: Snow;
};

export const LOOK_COOKIE = "look";

const oneOf = <T extends string>(set: Record<T, string>, value?: string) =>
	value && Object.hasOwn(set, value) ? (value as T) : undefined;

export function readLook(cookie = ""): Look {
	const [theme, frost, wallpaper, snow] = cookie.split(".");
	return {
		theme: oneOf(THEMES, theme) ?? "dark",
		frost: oneOf(FROSTS, frost) ?? "soft",
		wallpaper: oneOf(WALLPAPERS, wallpaper) ?? null,
		snow: oneOf(SNOW, snow) ?? "winter",
	};
}

export const writeLook = ({ theme, frost, wallpaper, snow }: Look) =>
	[theme, frost, wallpaper ?? "", snow].join(".");

/** The page with the settings. With `?look=` it shows the look someone shared. */
export const LOOK_PATH = "/appearance";

export const lookLink = (look: Look) =>
	`${LOOK_PATH}?${LOOK_COOKIE}=${writeLook(look)}`;

/** The look in a shared address, or null when there is none or it was changed by hand. */
export function sharedLook(text?: string) {
	const look = readLook(text);
	return writeLook(look) === text ? look : null;
}

/** Winter is December and January, in UTC so that the server and the browser agree. */
export const snows = ({ snow }: Look) =>
	snow === "always" ||
	(snow === "winter" && new Date().getUTCMonth() % 11 === 0);

export const wallpaperOf = ({ theme, wallpaper }: Look): Wallpaper =>
	wallpaper ?? (theme === "dark" ? "dusk" : "mist");

/** The colour along the top of each wallpaper, for the bars of the browser around the page. */
export const WALL_COLOR: Record<Wallpaper, string> = {
	dusk: "#1c154f",
	ember: "#521111",
	lagoon: "#061c1f",
	mist: "#d5b5a5",
};

/** `start` is the wallpaper a page opens on, before its folds glide to where they stay. */
export const wallpaperUrl = (name: Wallpaper, soft = false, start = false) =>
	`/walls/${name}${start ? "-start" : ""}${soft ? "-soft" : ""}.jpg`;
