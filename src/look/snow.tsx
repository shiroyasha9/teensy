import { useEffect, useRef } from "react";
import { snows } from "./look";
import { useLook } from "./look-provider";

const AREA_PER_FLAKE = 11_000;
/** Snow is slow, so 30 pictures a second look the same as 120 and cost far less. */
const FRAME_MS = 30;

/** `x` and `y` run from 0 to 1, so a window that changes size keeps its snow. */
type Flake = { x: number; y: number; size: number; fall: number; sway: number };

const newFlake = (): Flake => ({
	x: Math.random(),
	y: Math.random(),
	size: 0.8 + Math.random() * 2.2,
	fall: 14 + Math.random() * 34,
	sway: Math.random() * 6,
});

/** Falls between the wallpaper and what stands in front of it. */
export const Snow = () => (snows(useLook().look) ? <Falling /> : null);

function Falling() {
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const el = canvas.current;
		const pen = el?.getContext("2d");
		if (
			!(el && pen) ||
			matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			return;
		}
		const flakes: Flake[] = [];
		const fit = () => {
			el.width = innerWidth;
			el.height = innerHeight;
			pen.fillStyle = getComputedStyle(el).color;
			const count = Math.round((innerWidth * innerHeight) / AREA_PER_FLAKE);
			flakes.length = Math.min(flakes.length, count);
			while (flakes.length < count) {
				flakes.push(newFlake());
			}
		};
		let frame = 0;
		let last = performance.now();
		const draw = (now: number) => {
			frame = requestAnimationFrame(draw);
			if (now - last < FRAME_MS) {
				return;
			}
			// A tab that was hidden must not make the snow jump.
			const passed = Math.min(0.05, (now - last) / 1000);
			last = now;
			pen.clearRect(0, 0, innerWidth, innerHeight);
			for (const f of flakes) {
				f.y += (f.fall * passed) / innerHeight;
				if (f.y > 1.01) {
					f.y = -0.01;
					f.x = Math.random();
				}
				pen.globalAlpha = 0.3 + f.size / 5;
				pen.beginPath();
				pen.arc(
					f.x * innerWidth + Math.sin(now / 1400 + f.sway) * 12,
					f.y * innerHeight,
					f.size,
					0,
					Math.PI * 2,
				);
				pen.fill();
			}
		};
		fit();
		addEventListener("resize", fit);
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			removeEventListener("resize", fit);
		};
	}, []);
	return (
		<canvas
			ref={canvas}
			aria-hidden="true"
			className="pointer-events-none fixed inset-0 size-full text-(--snow)"
		/>
	);
}
