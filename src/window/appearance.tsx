import type { ReactNode } from "react";
import {
	FROSTS,
	SNOW,
	THEMES,
	WALLPAPERS,
	wallpaperOf,
	wallpaperUrl,
} from "@/look/look";
import { useLook } from "@/look/look-provider";
import { Droplet } from "@/ui/droplet";
import { Title } from "./title";

const entries = <T extends string>(names: Record<T, string>) =>
	Object.entries(names) as [T, string][];

const Group = ({ name, children }: { name: string; children: ReactNode }) => (
	<fieldset>
		<legend className="pb-2 text-dim">{name}</legend>
		{children}
	</fieldset>
);

function Segments<T extends string>({
	names,
	now,
	onPick,
}: {
	names: Record<T, string>;
	now: T;
	onPick: (value: T) => void;
}) {
	return (
		<Droplet
			at={Object.keys(names).indexOf(now)}
			className="rounded-full bg-hover p-[3px] inset-ring inset-ring-line"
		>
			{entries(names).map(([value, name]) => (
				<button
					key={value}
					type="button"
					aria-pressed={value === now}
					onClick={() => onPick(value)}
					data-drop-item
					className="h-9 flex-1 rounded-full font-medium text-dim aria-pressed:text-ink max-phone:h-11"
				>
					{name}
				</button>
			))}
		</Droplet>
	);
}

export function Appearance() {
	const { look, change } = useLook();
	return (
		<>
			<Title>Appearance</Title>
			<Group name="Theme">
				<Segments
					names={THEMES}
					now={look.theme}
					onPick={(theme) => change({ theme })}
				/>
			</Group>
			<Group name="Glass">
				<Segments
					names={FROSTS}
					now={look.frost}
					onPick={(frost) => change({ frost })}
				/>
			</Group>
			<Group name="Snow">
				<Segments
					names={SNOW}
					now={look.snow}
					onPick={(snow) => change({ snow })}
				/>
			</Group>
			<Group name="Wallpaper">
				<div className="grid grid-cols-4 gap-2.5">
					{entries(WALLPAPERS).map(([wallpaper, name]) => (
						<button
							key={wallpaper}
							type="button"
							aria-pressed={wallpaper === wallpaperOf(look)}
							onClick={() => change({ wallpaper })}
							className="group text-dim aria-pressed:text-ink"
						>
							<img
								src={wallpaperUrl(wallpaper, true)}
								alt=""
								className="h-[58px] w-full rounded-xl object-cover outline-offset-2 outline-ink group-aria-pressed:outline-2"
							/>
							<span className="mt-1.5 block text-[13px]">{name}</span>
						</button>
					))}
				</div>
			</Group>
		</>
	);
}
