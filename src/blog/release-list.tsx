import { cn } from "@/ui/cn";
import { Cover, releaseDate } from "./cover";
import type { Release } from "./releases";

/** The left side of the window while it shows the release notes. */
export const ReleaseList = ({
	releases,
	open,
	onPick,
}: {
	releases: Release[];
	open?: Release;
	onPick: (release: Release) => void;
}) => (
	<ul className="grid gap-1 pt-1">
		{releases.map((release) => {
			const { version, subtitle, date, cover } = release;
			return (
				<li key={version} data-on={release === open}>
					<button
						type="button"
						tabIndex={-1}
						onClick={() => onPick(release)}
						className={cn(
							"flex w-full items-center gap-4 rounded-[18px] p-2 text-left hover:bg-hover",
							release === open && "bg-on max-phone:bg-transparent",
						)}
					>
						<Cover
							version={version}
							wallpaper={cover}
							small
							className="h-[72px] w-[124px] flex-none rounded-[12px] text-[28px]"
						/>
						<span className="grid gap-0.5">
							<strong className="text-[15px] font-semibold tracking-[-0.01em]">
								Teensy {version}
							</strong>
							<span>{subtitle}</span>
							<span className="text-[13px] text-dim">{releaseDate(date)}</span>
						</span>
					</button>
				</li>
			);
		})}
	</ul>
);
