import { useEffect, useEffectEvent, useRef, useState } from "react";
import { loadImage } from "@/ui/load-image";
import { showBehindGlass } from "./behind-glass";
import { type Wallpaper as Name, wallpaperUrl } from "./look";
import type { Silk } from "./silk";

// Outside the component, because React Compiler skips a function with an import() in it.
const loadSilk = () =>
	matchMedia("(prefers-reduced-motion: reduce)").matches
		? Promise.resolve(null)
		: import("./silk").catch(() => null);

/** The picture behind everything. A change refolds the cloth on it, and the glass in front shows that too. */
export function Wallpaper({ name }: { name: Name }) {
	const image = useRef<HTMLImageElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const silk = useRef<Silk>(null);
	// The picture follows only once the cloth hides it.
	const [picture, setPicture] = useState(name);
	const [moving, setMoving] = useState(false);

	const changes = useRef(0);

	const rest = useEffectEvent(async () => {
		const sharp = image.current;
		const change = changes.current;
		const loaded = await Promise.all([
			loadImage(wallpaperUrl(picture, true)),
			sharp?.decode(),
		]).catch(() => null);
		if (sharp && loaded && change === changes.current) {
			showBehindGlass({ sharp, soft: loaded[0] });
			setMoving(false);
		}
	});
	const onStill = useEffectEvent(() => {
		if (silk.current) {
			// The pictures may take a while, or never come.
			showBehindGlass(silk.current.pictures);
		}
		void rest();
	});
	const change = useEffectEvent(
		(module: Awaited<ReturnType<typeof loadSilk>>) => {
			const el = canvas.current;
			changes.current += 1;
			if (el && module && !silk.current) {
				silk.current = module.hangSilk(el, picture, () => onStill());
			}
			if (silk.current?.moveTo(name)) {
				showBehindGlass(silk.current.pictures, true);
				setMoving(true);
			}
			setPicture(name);
		},
	);
	const follow = useEffectEvent(() => {
		if (name !== picture) {
			void loadSilk().then(change);
		} else if (!moving) {
			void rest();
		}
	});

	useEffect(() => follow(), [name, picture]);
	useEffect(() => () => silk.current?.stop(), []);
	return (
		<div
			aria-hidden="true"
			className="fixed inset-0 bg-(image:--behind) bg-cover bg-center"
		>
			<img
				ref={image}
				src={wallpaperUrl(picture)}
				alt=""
				className="absolute inset-0 size-full object-cover"
			/>
			<canvas
				ref={canvas}
				hidden={!moving}
				className="absolute inset-0 size-full"
			/>
		</div>
	);
}
