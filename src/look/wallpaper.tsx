import { useEffect, useEffectEvent, useRef, useState } from "react";
import { preload } from "react-dom";
import { loadImage } from "@/ui/load-image";
import { pictureReady, showBehindGlass } from "./behind-glass";
import { type Wallpaper as Name, wallpaperUrl } from "./look";
import type { Silk } from "./silk";

// Outside the component, because React Compiler skips a function with an import() in it.
const loadSilk = () =>
	matchMedia("(prefers-reduced-motion: reduce)").matches
		? Promise.resolve(null)
		: import("./silk").catch(() => null);

/** Compiling the cloth must not hold up the start of the page. Safari has no idle callback. */
const idle = () =>
	new Promise<void>((resolve) => {
		if ("requestIdleCallback" in window) {
			requestIdleCallback(() => resolve(), { timeout: 400 });
		} else {
			setTimeout(resolve, 100);
		}
	});

/** The picture behind everything. A change refolds the cloth on it, and the glass in front shows that too. */
export function Wallpaper({ name }: { name: Name }) {
	const image = useRef<HTMLImageElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const silk = useRef<Silk>(null);
	// The picture follows only once the cloth hides it.
	const [picture, setPicture] = useState({ name, start: true });
	const [moving, setMoving] = useState(false);
	const soft = wallpaperUrl(picture.name, true, picture.start);
	// The glass cannot start without it. React preloads the picture itself.
	preload(soft, { as: "image" });

	const changes = useRef(0);

	type SilkModule = Awaited<ReturnType<typeof loadSilk>>;
	const follow = (cloth: Silk) => {
		showBehindGlass(cloth.pictures, true);
		setMoving(true);
	};
	const rest = useEffectEvent(async () => {
		const sharp = image.current;
		const change = changes.current;
		const loaded = await Promise.all([loadImage(soft), sharp?.decode()]).catch(
			() => null,
		);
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
	const hang = useEffectEvent((module: SilkModule) => {
		if (canvas.current && module && !silk.current) {
			silk.current = module.hangSilk(
				canvas.current,
				picture.name,
				picture.start,
				() => onStill(),
			);
		}
		return silk.current;
	});
	/** The page has just opened: the folds glide to where they stay. */
	const greet = useEffectEvent((module: SilkModule) => {
		if (silk.current) {
			return;
		}
		const cloth = hang(module);
		if (cloth) {
			cloth.glide();
			follow(cloth);
			setPicture({ name, start: false });
		}
	});
	const change = useEffectEvent((module: SilkModule) => {
		changes.current += 1;
		const cloth = hang(module);
		const moves = cloth?.moveTo(name) ?? false;
		if (cloth && moves) {
			follow(cloth);
		}
		// Without the cloth it stays with the start pictures, which `--behind` shows too.
		setPicture({ name, start: !moves });
	});
	const keepUp = useEffectEvent(() => {
		if (name !== picture.name) {
			void loadSilk().then(change);
		} else if (!moving) {
			void rest();
		}
	});

	useEffect(() => {
		void Promise.all([loadSilk(), pictureReady.then(idle)]).then(([module]) =>
			greet(module),
		);
	}, []);
	useEffect(() => keepUp(), [name, picture]);
	useEffect(() => () => silk.current?.stop(), []);
	return (
		<div
			aria-hidden="true"
			className="fixed inset-0 bg-(image:--behind) bg-cover bg-center"
		>
			<img
				ref={image}
				src={wallpaperUrl(picture.name, false, picture.start)}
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
