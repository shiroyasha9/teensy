import { dateText } from "@/links/format";
import { type Wallpaper, wallpaperUrl } from "@/look/look";
import { cn } from "@/ui/cn";
import { Hand } from "@/ui/hand";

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
