import type { Wallpaper } from "@/look/look";

export type Release = {
	version: string;
	subtitle: string;
	/** Such as "2025-12-04". */
	date: string;
	changelog: string;
	cover: Wallpaper;
};

export const findRelease = (version: string) =>
	releases.find((r) => r.version === version);

/** Newest first. The texts are in releases/, apart from this list, so that only their own page loads them. */
export const releases: [Release, ...Release[]] = [
	{
		version: "v8",
		subtitle: "A whole new Teensy 🤏",
		date: "2026-12-28",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@7...teensy@8",
		cover: "dusk",
	},
	{
		version: "v7",
		subtitle: "A security fix, then everything else",
		date: "2025-12-04",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@6...teensy@7",
		cover: "mist",
	},
	{
		version: "v6",
		subtitle: "Quicker to wake up",
		date: "2024-04-30",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@5...teensy@6",
		cover: "lagoon",
	},
	{
		version: "v5",
		subtitle: "Short links learn a new trick",
		date: "2023-11-05",
		changelog:
			"https://github.com/shiroyasha9/teensy/compare/teensy@4.1...teensy@5",
		cover: "ember",
	},
];
