import type { ReactNode } from "react";
import { dateText } from "@/links/format";
import { type Wallpaper, wallpaperUrl } from "@/look/look";
import { Snow } from "@/look/snow";
import { cn } from "@/ui/cn";
import { Hand } from "@/ui/hand";
import { Footer } from "@/window/about";

export const BlogPage = ({ children }: { children: ReactNode }) => (
	<>
		<Snow />
		<main className="relative mx-auto grid min-h-dvh max-w-[760px] grid-cols-1 content-start justify-items-center gap-6 px-5 py-14 max-phone:px-3 max-phone:py-4">
			{children}
			<Footer />
		</main>
	</>
);

/** The picture of a release: its number, pinched, on one of the wallpapers. */
export const Cover = ({
	version,
	wallpaper,
	small,
	className,
}: {
	version: string;
	wallpaper: Wallpaper;
	/** Uses the small, soft picture: the full one is 40 times as large to load. */
	small?: boolean;
	className?: string;
}) => (
	<div
		aria-hidden="true"
		style={{ backgroundImage: `url(${wallpaperUrl(wallpaper, small)})` }}
		className={cn(
			"flex items-center justify-center overflow-hidden bg-cover bg-center",
			className,
		)}
	>
		<Hand className="size-[1.05em]" />
		<span className="font-semibold tracking-[-0.06em] text-white text-shadow-[0_2px_18px_#0007]">
			{version}
		</span>
	</div>
);

export const releaseDate = (date: string) => dateText(Date.parse(date), "UTC");
