import { ScriptOnce } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { snows } from "./look";
import { useLook } from "./look-provider";

/** The canvas keeps its snow, for the flakes that fall on it and for the hand that shakes it off. */
export type LedgeCanvas = HTMLCanvasElement & {
	/** Where the edge under the snow is on the screen. */
	edge?: () => number;
	/** Adds a flake at a place on the screen. False when it misses, or falls past the edge. */
	land?: (x: number, size: number) => boolean;
	snow?: {
		/** Points between two heights. */
		step: number;
		/** The heights, and how far down the round corner lies under each of them. */
		now: () => { heights: number[]; dips: number[] };
		paint: () => void;
	};
};

/** From the top of the canvas to the edge. The classes of the canvas put it there. */
const ABOVE = 12;

/**
 * Lets snow lie on `canvas`. The server also sends this function as text, to run before the app has loaded,
 * so it can use nothing from outside itself.
 */
function settle(canvas: LedgeCanvas, above: number) {
	const pen = canvas.getContext("2d");
	if (!pen || matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return;
	}
	const step = 2;
	const css = getComputedStyle(canvas);
	const corner = Number.parseFloat(css.getPropertyValue("--corner"));
	const depth = Number.parseFloat(css.getPropertyValue("--depth"));
	const seeds = Array.from({ length: 4 }, () => Math.random() * 100);
	const [a = 0, b = 0, c = 0, d = 0] = seeds;
	/** Snow lies in long, low mounds: from about a third to all of the depth. */
	const mound = (x: number) =>
		0.6 +
		0.25 * Math.sin(x / 97 + a) +
		0.11 * Math.sin(x / 41 + b) +
		0.04 * Math.sin(x / 13 + c);
	let heights: number[] = [];
	let dips: number[] = [];
	/** The most that stays on each place. */
	let most: number[] = [];

	const paint = () => {
		const top = (i: number) => above + (dips[i] ?? 0) - (heights[i] ?? 0);
		const last = heights.length - 1;
		pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
		const shade = pen.createLinearGradient(0, above - depth, 0, above + 1.5);
		shade.addColorStop(0.35, css.getPropertyValue("--snow"));
		shade.addColorStop(1, css.getPropertyValue("--snow-shade"));
		pen.fillStyle = shade;
		pen.beginPath();
		pen.moveTo(0, top(0));
		for (let i = 1; i <= last; i++) {
			pen.lineTo(i * step, top(i));
		}
		for (let i = last; i >= 0; i--) {
			// It hangs over the edge a little where it is deep.
			const hang = 0.16 + 0.12 * Math.sin((i * step) / 17 + b);
			pen.lineTo(i * step, above + (dips[i] ?? 0) + (heights[i] ?? 0) * hang);
		}
		pen.fill();
		// Single flakes along the top, or it looks poured.
		pen.fillStyle = css.getPropertyValue("--snow");
		for (let i = 0; i <= last; i++) {
			const luck = Math.abs(Math.sin(i * 12.9898 + d) * 43_758.5453) % 1;
			const height = heights[i] ?? 0;
			if (luck < 0.3 && height > 0.8) {
				pen.globalAlpha = 0.5 + luck;
				pen.beginPath();
				pen.arc(
					i * step + luck * 6,
					top(i) + 0.5 - luck,
					0.5 + luck * 2.6,
					0,
					Math.PI * 2,
				);
				pen.fill();
			}
		}
		pen.globalAlpha = 1;
	};
	const fit = () => {
		const { clientWidth: width, clientHeight: height } = canvas;
		const scale = Math.min(2, devicePixelRatio);
		canvas.width = width * scale;
		canvas.height = height * scale;
		pen.scale(scale, scale);
		const old = heights;
		const places = Array.from(
			{ length: Math.floor(width / step) + 1 },
			(_, i) => i * step,
		);
		const fromEnd = (x: number) => Math.min(x, width - x);
		dips = places.map((x) => {
			const inside = Math.max(0, corner - fromEnd(x));
			return corner - Math.sqrt(corner * corner - inside * inside);
		});
		most = places.map((x) => {
			// Nothing holds on where the corner gets steep.
			const flat = Math.min(
				1,
				Math.max(0, (fromEnd(x) - corner * 0.5) / (corner * 2)),
			);
			return depth * mound(x) * flat * flat * (3 - 2 * flat);
		});
		// A dusting to begin with. Another size keeps what there is.
		heights = most.map((m, i) =>
			old.length
				? Math.min(m, old[Math.floor((i * old.length) / most.length)] ?? 0)
				: m * 0.5,
		);
		paint();
	};
	canvas.edge = () => canvas.getBoundingClientRect().top + above;
	canvas.land = (x, size) => {
		const middle = (x - canvas.getBoundingClientRect().left) / step;
		if (!most[Math.round(middle)] || Math.random() < 0.3) {
			return false;
		}
		const reach = 4 + size * 3;
		const from = Math.max(0, Math.ceil(middle - reach));
		const to = Math.min(most.length - 1, Math.floor(middle + reach));
		for (let i = from; i <= to; i++) {
			const height = heights[i] ?? 0;
			const room = most[i] ?? 0;
			const free = room ? 1 - height / room : 0;
			const near = 1 + Math.cos(((i - middle) / reach) * Math.PI);
			heights[i] = height + size * 0.16 * near * Math.max(0, free);
		}
		paint();
		return true;
	};
	canvas.snow = { step, paint, now: () => ({ heights, dips }) };
	new ResizeObserver(fit).observe(canvas);
	fit();
}

/** Snow on the top edge of the window. On a phone it lies on the search field. */
export function Ledge() {
	const { look } = useLook();
	return snows(look) ? <Lying /> : null;
}

function Lying() {
	const canvas = useRef<LedgeCanvas>(null);
	useEffect(() => {
		const el = canvas.current;
		if (el && !el.snow) {
			settle(el, ABOVE);
		}
	}, []);
	return (
		<>
			<canvas
				ref={canvas}
				data-ledge
				aria-hidden="true"
				// The script has given it a size by the time React looks.
				suppressHydrationWarning
				className="pointer-events-none absolute inset-x-0 -top-3 z-20 h-8 w-full [--corner:26px] [--depth:8px] max-phone:inset-x-3 max-phone:top-[calc(52px+env(safe-area-inset-top))] max-phone:w-[calc(100%-24px)] max-phone:[--corner:27px] max-phone:[--depth:6px]"
			/>
			<ScriptOnce>
				{`(${String(settle)})(document.currentScript.previousElementSibling, ${ABOVE})`}
			</ScriptOnce>
		</>
	);
}

/** Room under the edge for what falls. */
const DROP = 340;
const GRAVITY = 1150;
const LIFE = 0.85;

/** The hand shakes the window: the snow slides off in clumps, from the hand on the left to the other end. */
export function shakeSnow() {
	const canvas = document.querySelector<LedgeCanvas>("[data-ledge]");
	const snow = canvas?.snow;
	if (!(canvas && snow)) {
		return;
	}
	const { step } = snow;
	const { heights, dips } = snow.now();
	const box = canvas.getBoundingClientRect();
	const air = document.createElement("canvas");
	const pen = air.getContext("2d");
	if (!pen) {
		return;
	}
	const scale = Math.min(2, devicePixelRatio);
	air.width = box.width * scale;
	air.height = DROP * scale;
	air.ariaHidden = "true";
	air.className = "pointer-events-none fixed z-40";
	air.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${DROP}px`;
	pen.scale(scale, scale);
	pen.fillStyle = getComputedStyle(canvas).getPropertyValue("--snow");

	const before = [...heights];
	const clumps: { from: number; to: number; at: number }[] = [];
	const grains: {
		x: number;
		y: number;
		size: number;
		at: number;
		drift: number;
		weight: number;
	}[] = [];
	for (let from = 0; from < heights.length;) {
		const to = Math.min(
			heights.length,
			from + 6 + Math.floor(Math.random() * 16),
		);
		const at = (from / heights.length) * 0.24 + Math.random() * 0.12;
		clumps.push({ from, to, at });
		const mass = before.slice(from, to).reduce((sum, h) => sum + h, 0);
		for (let n = 0; n < mass / 4; n++) {
			const i = from + Math.floor(Math.random() * (to - from));
			const high = Math.random();
			grains.push({
				x: i * step,
				y: ABOVE + (dips[i] ?? 0) - (before[i] ?? 0) * high,
				size: 0.7 + Math.random() ** 2 * 2.1,
				// The lowest lets go first, and the rest follows.
				at: at + high * 0.05,
				drift: (Math.random() - 0.5) * 34,
				weight: 0.7 + Math.random() * 0.3,
			});
		}
		from = to;
	}
	document.body.append(air);
	const start = performance.now();
	const draw = (now: number) => {
		// The window got another size, so none of the places are right any more.
		if (snow.now().heights !== heights) {
			air.remove();
			return;
		}
		const seconds = (now - start) / 1000;
		for (const { from, to, at } of clumps) {
			const left = 1 - Math.min(1, Math.max(0, (seconds - at) / 0.09));
			for (let i = from; i < to; i++) {
				const height = before[i] ?? 0;
				// A little of it always sticks.
				heights[i] = height * (0.1 + 0.9 * left);
			}
		}
		snow.paint();
		pen.clearRect(0, 0, box.width, DROP);
		let falling = false;
		for (const g of grains) {
			const t = seconds - g.at;
			falling ||= t < LIFE;
			if (t < 0 || t > LIFE) {
				continue;
			}
			pen.globalAlpha = Math.min(1, (1 - t / LIFE) * 1.8);
			pen.beginPath();
			pen.arc(
				g.x + g.drift * t,
				g.y + (GRAVITY * g.weight * t * t) / 2,
				g.size,
				0,
				Math.PI * 2,
			);
			pen.fill();
		}
		if (falling) {
			requestAnimationFrame(draw);
		} else {
			air.remove();
		}
	};
	requestAnimationFrame(draw);
}
