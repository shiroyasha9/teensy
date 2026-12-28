import { ScriptOnce } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { cn } from "@/ui/cn";
import { snows } from "./look";
import { useLook } from "./look-provider";

/** The canvas keeps the way to stop its snow, for whoever finds it already falling. */
type SnowCanvas = HTMLCanvasElement & { stopSnow?: () => void };

/**
 * Makes it snow on `canvas`. The server also sends this function as text, to run before the app has loaded,
 * so it can use nothing from outside itself.
 */
function fall(canvas: SnowCanvas) {
	const pen = canvas.getContext("2d");
	const hidden = !canvas.getClientRects().length;
	if (
		!pen ||
		hidden ||
		matchMedia("(prefers-reduced-motion: reduce)").matches
	) {
		return;
	}
	const areaPerFlake = 11_000;
	// Snow is slow, so 30 pictures a second look the same as 120 and cost far less.
	const frameMs = 30;
	// x and y run from 0 to 1, so a window that changes size keeps its snow.
	const newFlake = () => ({
		x: Math.random(),
		y: Math.random(),
		size: 0.8 + Math.random() * 2.2,
		fall: 14 + Math.random() * 34,
		sway: Math.random() * 6,
	});
	const flakes: ReturnType<typeof newFlake>[] = [];
	const fit = () => {
		canvas.width = innerWidth;
		canvas.height = innerHeight;
		pen.fillStyle = getComputedStyle(canvas).color;
		const count = Math.round((innerWidth * innerHeight) / areaPerFlake);
		flakes.length = Math.min(flakes.length, count);
		while (flakes.length < count) {
			flakes.push(newFlake());
		}
	};
	let frame = 0;
	let last = 0;
	const draw = (now: number) => {
		frame = requestAnimationFrame(draw);
		if (now - last < frameMs) {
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
	canvas.stopSnow = () => {
		cancelAnimationFrame(frame);
		removeEventListener("resize", fit);
		canvas.stopSnow = undefined;
	};
}

/** Falls between the wallpaper and what stands in front of it. */
export const Snow = (props: { className?: string }) =>
	snows(useLook().look) ? <Falling {...props} /> : null;

function Falling({ className }: { className?: string }) {
	const canvas = useRef<SnowCanvas>(null);
	useEffect(() => {
		const el = canvas.current;
		if (el && !el.stopSnow) {
			fall(el);
		}
		return () => el?.stopSnow?.();
	}, []);
	return (
		<>
			<canvas
				ref={canvas}
				aria-hidden="true"
				// The script has given it a size by the time React looks.
				suppressHydrationWarning
				className={cn(
					"pointer-events-none fixed inset-0 size-full text-(--snow)",
					className,
				)}
			/>
			<ScriptOnce>
				{`(${String(fall)})(document.currentScript.previousElementSibling)`}
			</ScriptOnce>
		</>
	);
}
