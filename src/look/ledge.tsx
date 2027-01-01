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
		/** What falls from now on makes other drifts. */
		reshape: () => void;
		paint: () => void;
	};
};

/** From the top of the canvas to the edge. The classes of the canvas put it there. */
const ABOVE = 36;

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
	let seed = Math.random() * 1000;
	const ease = (t: number) => t * t * (3 - 2 * t);
	const luck = (n: number) =>
		Math.abs(Math.sin(n * 12.9898 + seed) * 43_758.5453) % 1;
	/** Smooth chance from 0 to 1, with a new value every `length` points. */
	const rough = (x: number, length: number) => {
		const at = Math.floor(x / length);
		const from = luck(at + length * 31);
		return from + (luck(at + 1 + length * 31) - from) * ease(x / length - at);
	};
	/** Drifts of all widths, so that some places are deep and others almost bare. */
	const drift = (x: number) =>
		Math.min(
			1,
			0.12 +
				1.6 *
					(0.52 * rough(x, depth * 6.5) +
						0.34 * rough(x, depth * 2.5) +
						0.14 * rough(x, depth)) **
						1.8,
		);
	let heights: number[] = [];
	let dips: number[] = [];
	/** The most that stays on each place. */
	let most: number[] = [];
	/** How far it reaches up from the edge and hangs over it, for each point of height. */
	let rises: number[] = [];
	let hangs: number[] = [];

	const paint = () => {
		const snow = css.getPropertyValue("--snow");
		const edge = (i: number) => above + (dips[i] ?? 0);
		const tops = heights.map((h, i) => edge(i) - h * (rises[i] ?? 0));
		const lips = heights.map((h, i) => edge(i) + h * (hangs[i] ?? 0));
		const first = most.findIndex(Boolean);
		const last = most.findLastIndex(Boolean);
		/** The lower `part` of the snow, from 0 to 1. */
		const layer = (part: number) => {
			pen.beginPath();
			for (let i = first; i <= last; i++) {
				const [top = 0, lip = 0] = [tops[i], lips[i]];
				pen.lineTo(i * step, lip - (lip - top) * part);
			}
			for (let i = last; i >= first; i--) {
				pen.lineTo(i * step, lips[i] ?? 0);
			}
		};
		pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
		pen.save();
		layer(1);
		pen.shadowColor = css.getPropertyValue("--snow-shadow");
		pen.shadowBlur = 5;
		pen.shadowOffsetY = 3;
		pen.fillStyle = snow;
		pen.fill();
		pen.shadowColor = "transparent";
		// Powder, so that the edge is not cut out.
		pen.strokeStyle = snow;
		pen.globalAlpha = 0.3;
		pen.stroke();
		// From here on, only on the snow itself.
		pen.globalCompositeOperation = "source-atop";
		pen.fillStyle = css.getPropertyValue("--snow-shade");
		pen.globalAlpha = 0.1;
		for (let part = 0.72; part > 0; part -= 0.08) {
			layer(part);
			pen.fill();
		}
		for (let i = first; i <= last; i++) {
			const deep = heights[i] ?? 0;
			const [top = 0, lip = 0] = [tops[i], lips[i]];
			// The light comes from the top left, so the right side of a drift is darker.
			const slope =
				((heights[i - 6] ?? deep) - (heights[i + 6] ?? deep)) / (12 * step);
			pen.globalAlpha = Math.min(0.5, Math.max(0, slope * 1.3));
			pen.fillRect(i * step - step / 2, top, step, lip - top);
			// Grains that turn away from the light.
			if (luck(i + 300) < 0.25) {
				pen.globalAlpha = 0.45;
				pen.fillRect(i * step, top + deep * luck(i + 600), 0.9, 0.9);
			}
		}
		pen.restore();
	};
	const fit = () => {
		const { clientWidth: width, clientHeight: height } = canvas;
		const scale = Math.min(2, devicePixelRatio);
		canvas.width = width * scale;
		canvas.height = height * scale;
		pen.scale(scale, scale);
		const old = { heights, most };
		shape();
		// A dusting to begin with. At another size each place stays as full as it was.
		heights = most.map((m, i) => {
			const at = Math.floor((i * old.most.length) / most.length);
			const room = old.most[at];
			return m * (room ? (old.heights[at] ?? 0) / room : 0.4);
		});
		paint();
	};
	const shape = () => {
		const width = canvas.clientWidth;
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
				Math.max(0, (fromEnd(x) - corner * 0.3) / (corner * 1.1)),
			);
			return depth * drift(x) * ease(flat);
		});
		rises = places.map(
			(x, i) => 0.9 + 0.14 * rough(x + 5000, 9) + 0.05 * luck(i + 7000),
		);
		// The lip hangs further in some places than in others.
		hangs = places.map((x) => 0.05 + 0.24 * rough(x + 9000, 26) ** 2);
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
			// It grows evenly for about ten minutes, and slows down when it is nearly full.
			const free = room ? Math.min(1, 3 * (1 - height / room)) : 0;
			const near = 1 + Math.cos(((i - middle) / reach) * Math.PI);
			heights[i] = height + size * room * 0.01 * near * Math.max(0, free);
		}
		paint();
		return true;
	};
	canvas.snow = {
		step,
		paint,
		now: () => ({ heights, dips }),
		reshape: () => {
			seed = Math.random() * 1000;
			shape();
			paint();
		},
	};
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
				className="pointer-events-none absolute inset-x-0 -top-9 z-20 h-15 w-full [--corner:26px] [--depth:28px] max-phone:inset-x-3 max-phone:top-[calc(28px+env(safe-area-inset-top))] max-phone:w-[calc(100%-24px)] max-phone:[--corner:27px] max-phone:[--depth:12px]"
			/>
			<ScriptOnce>
				{`(${String(settle)})(document.currentScript.previousElementSibling, ${ABOVE})`}
			</ScriptOnce>
		</>
	);
}

const GRAVITY = 1150;

/** The hand shakes the window: the snow slides off in clumps, from the hand on the left to the other end, and falls out of the page. */
export function shakeSnow() {
	const canvas = document.querySelector<LedgeCanvas>("[data-ledge]");
	const snow = canvas?.snow;
	if (!(canvas && snow)) {
		return;
	}
	const { step } = snow;
	const { heights, dips } = snow.now();
	const box = canvas.getBoundingClientRect();
	const drop = innerHeight - box.top;
	const air = document.createElement("canvas");
	const pen = air.getContext("2d");
	if (!pen) {
		return;
	}
	const scale = Math.min(2, devicePixelRatio);
	air.width = box.width * scale;
	air.height = drop * scale;
	air.ariaHidden = "true";
	air.className = "pointer-events-none fixed z-40";
	air.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${drop}px`;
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
		for (let n = 0; n < mass / 7; n++) {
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
	let sliding = true;
	const draw = (now: number) => {
		// The window got another size, so none of the places are right any more.
		if (snow.now().heights !== heights) {
			air.remove();
			return;
		}
		const seconds = (now - start) / 1000;
		if (sliding) {
			sliding = false;
			for (const { from, to, at } of clumps) {
				const left = 1 - Math.min(1, Math.max(0, (seconds - at) / 0.09));
				sliding ||= left > 0;
				for (let i = from; i < to; i++) {
					const height = before[i] ?? 0;
					// A little of it always sticks.
					heights[i] = height * (0.1 + 0.9 * left);
				}
			}
			if (sliding) {
				snow.paint();
			} else {
				snow.reshape();
			}
		}
		pen.clearRect(0, 0, box.width, drop);
		let falling = false;
		for (const g of grains) {
			const t = Math.max(0, seconds - g.at);
			const y = g.y + (GRAVITY * g.weight * t * t) / 2;
			if (y > drop) {
				continue;
			}
			falling = true;
			if (t > 0) {
				pen.beginPath();
				pen.arc(g.x + g.drift * t, y, g.size, 0, Math.PI * 2);
				pen.fill();
			}
		}
		if (falling) {
			requestAnimationFrame(draw);
		} else {
			air.remove();
		}
	};
	requestAnimationFrame(draw);
}
