import { useNavigate } from "@tanstack/react-router";
import { Link2 } from "lucide-react";
import type { ReactNode } from "react";
import {
	FROSTS,
	LOOK_PATH,
	type Look,
	lookLink,
	SNOW,
	THEMES,
	WALLPAPERS,
	wallpaperOf,
	wallpaperUrl,
	writeLook,
} from "@/look/look";
import { useLook } from "@/look/look-provider";
import { Button } from "@/ui/button";
import { copyAndTell } from "@/ui/copy-text";
import { Droplet } from "@/ui/droplet";
import { Title } from "./title";
import { IN_PLACE } from "./use-address";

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
	const { look, shared, change } = useLook();
	const navigate = useNavigate();
	const show = (next?: Look) =>
		navigate({
			to: LOOK_PATH,
			search: { look: next && writeLook(next) },
			...IN_PLACE,
		});
	const pick = (part: Partial<Look>) =>
		shared ? void show({ ...look, ...part }) : change(part);
	const copy = () =>
		copyAndTell(
			`${location.origin}${lookLink(look)}`,
			"Copied a link to this look",
		);
	return (
		<>
			<Title>{shared ? "Try on this look" : "Appearance"}</Title>
			{shared && (
				<div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-on p-4">
					<p className="w-full">
						Someone shared their look with you. Yours stays as it is unless you
						keep this one.
					</p>
					<Button
						onClick={() => {
							change(look);
							void show();
						}}
					>
						Keep this look
					</Button>
					<Button look="quiet" onClick={() => void show()}>
						Back to mine
					</Button>
				</div>
			)}
			<Group name="Theme">
				<Segments
					names={THEMES}
					now={look.theme}
					onPick={(theme) => pick({ theme })}
				/>
			</Group>
			<Group name="Glass">
				<Segments
					names={FROSTS}
					now={look.frost}
					onPick={(frost) => pick({ frost })}
				/>
			</Group>
			<Group name="Snow">
				<Segments
					names={SNOW}
					now={look.snow}
					onPick={(snow) => pick({ snow })}
				/>
			</Group>
			<Group name="Wallpaper">
				<div className="grid grid-cols-4 gap-2.5">
					{entries(WALLPAPERS).map(([wallpaper, name]) => (
						<button
							key={wallpaper}
							type="button"
							aria-pressed={wallpaper === wallpaperOf(look)}
							onClick={() => pick({ wallpaper })}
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
			{!shared && (
				<div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
					<Button look="quiet" onClick={copy}>
						<Link2 size={16} strokeWidth={2.2} />
						Copy link to this look
					</Button>
					<p className="text-dim">Whoever opens it can try your look on.</p>
				</div>
			)}
		</>
	);
}
