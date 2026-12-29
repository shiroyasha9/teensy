import type { Wallpaper } from "@/look/look";

export type Release = {
	version: string;
	subtitle: string;
	/** For search engines and the feed. */
	description: string;
	/** Such as "2025-12-04". */
	date: string;
	changelog: string;
	cover: Wallpaper;
};

/** For feeds and head tags. Inside the app, use `releaseLink`. */
export const releasePath = (version: string) => `/blogs/releases/${version}`;

export const findRelease = (version: string) =>
	releases.find((r) => r.version === version);

/** The version in an address of the release notes, or an empty object for the list of them. */
export const notesAt = (pathname: string) => {
	const found = pathname.match(/^\/blogs(?:\/releases\/([^/]+))?\/?$/);
	return found && { version: found[1] };
};

export const noteSearch = (
	search: Record<string, unknown>,
): { full?: true } => ({
	/** Over the whole window, to read. */
	full: search.full === true || undefined,
});

/** The release that is open at an address. The list of them opens the newest. */
export const releaseAt = (pathname: string) => {
	const notes = notesAt(pathname);
	return notes ? findRelease(notes.version ?? releases[0].version) : undefined;
};

/** Newest first. The texts are in releases/, apart from this list, so that only their own page loads them. */
export const releases: [Release, ...Release[]] = [
	{
		version: "v8",
		subtitle: "A whole new Teensy 🤏",
		description:
			"Teensy, rebuilt from scratch: one field for everything, names you can say out loud, faster links, and a new look in glass.",
		date: "2026-12-28",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@7...teensy@8",
		cover: "dusk",
	},
	{
		version: "v7",
		subtitle: "A security fix, then everything else",
		description:
			"A security fix, a new way to sign in, Next.js 16, and builds that take 50 seconds instead of 3 minutes.",
		date: "2025-12-04",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@6...teensy@7",
		cover: "mist",
	},
	{
		version: "v6",
		subtitle: "Quicker to wake up",
		description:
			"Links open sooner after a quiet time, because Drizzle replaced Prisma.",
		date: "2024-04-30",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@5...teensy@6",
		cover: "lagoon",
	},
	{
		version: "v5",
		subtitle: "Short links learn a new trick",
		description:
			"Add a search to the end of a short link, and Teensy passes it on to the page. The yellow look is gone, and Google is the only way to sign in.",
		date: "2023-11-05",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@4.1...teensy@5",
		cover: "ember",
	},
];
