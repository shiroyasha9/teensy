import { LiquidGlass, LiquidGlassWebGL } from "apple-liquid-glass-webgl";
import { painter } from "@/look/behind-glass";

/** A box in points, from the top left of the canvas or the page. */
type Box = { x: number; y: number; width: number; height: number };

/** Room around the track for the drop, which is taller than the track while it is held. */
const ROOM = 28;
/** The words look this much larger through the drop. */
const MAGNIFY = 1.1;
const GLASS = {
	refraction: 34,
	edgeReach: 0.1,
	edgeWidth: 0.3,
	dispersion: 1.7,
	frost: 0,
	backdropBlur: 0,
	body: 0.25,
	absorption: 0.05,
	tint: 0.1,
	rim: 0.9,
	reflection: 0.5,
	highlight: 0.95,
	echo: 0.1,
	hairline: 0.5,
};

/** One lens for the whole page: only one drop can be held at a time, and browsers allow few WebGL canvases. */
let shared: {
	canvas: HTMLCanvasElement;
	scene: HTMLCanvasElement;
	glass: LiquidGlassWebGL;
} | null = null;

/** Gets the lens ready, so that the first press does not wait for it. */
export function warmLens() {
	if (shared || !LiquidGlass.isSupported()) {
		return;
	}
	const canvas = document.createElement("canvas");
	canvas.setAttribute("aria-hidden", "true");
	canvas.className = "pointer-events-none absolute z-10 max-w-none";
	try {
		shared = {
			canvas,
			scene: document.createElement("canvas"),
			glass: new LiquidGlassWebGL(canvas, {
				material: GLASS,
				compositeMode: "overlay",
				autoResize: false,
			}),
		};
	} catch {
		// Without WebGL the drop stays the plain pill it is at rest.
	}
}

/** Puts the lens over a track. Null as long as there is none. */
export function placeLens(track: HTMLElement, items: HTMLElement[]) {
	if (!shared) {
		return null;
	}
	const { canvas, scene, glass } = shared;
	const { offsetWidth, offsetHeight } = track;
	const width = offsetWidth + ROOM * 2;
	const height = offsetHeight + ROOM * 2;
	const sharp = Math.min(devicePixelRatio, 2);
	Object.assign(canvas.style, {
		left: `${-ROOM}px`,
		top: `${-ROOM}px`,
		width: `${width}px`,
		height: `${height}px`,
		opacity: "0",
	});
	track.append(canvas);
	scene.width = width * sharp;
	scene.height = height * sharp;
	const pen = scene.getContext("2d");
	if (!pen) {
		return null;
	}
	const { left, top } = track.getBoundingClientRect();
	pen.setTransform(
		sharp,
		0,
		0,
		sharp,
		(ROOM - left) * sharp,
		(ROOM - top) * sharp,
	);
	paintUnder(pen, track);
	for (const item of items) {
		paintLabel(pen, item, getComputedStyle(track).getPropertyValue("--held"));
	}
	glass.resize(width, height, sharp);
	glass.setBackdrop(scene, { update: "static", shouldRender: false });
	return {
		/** Draws the drop at `box`, measured from the track. `seen` runs from 0 to 1. */
		draw(box: Box, seen: number) {
			canvas.style.opacity = String(seen);
			glass.setElements(
				[
					{
						id: "drop",
						shape: "pill",
						x: box.x + ROOM,
						y: box.y + ROOM,
						width: box.width,
						height: box.height,
					},
				],
				false,
			);
			glass.render({ force: true, dpr: sharp });
		},
		remove: () => canvas.remove(),
	};
}

/** Paints what the page shows under a track: the wallpaper, each pane of glass over it, and the track itself. */
function paintUnder(pen: CanvasRenderingContext2D, track: HTMLElement) {
	painter("soft")(pen);
	const above: HTMLElement[] = [];
	for (let el: HTMLElement | null = track; el; el = el.parentElement) {
		above.unshift(el);
	}
	for (const el of above) {
		if (el === document.body || el === document.documentElement) {
			continue;
		}
		const glass = el.querySelector<HTMLElement>(":scope > .glass-surface");
		const drawn = glass?.querySelector("canvas");
		if (glass && drawn) {
			const box = drawn.getBoundingClientRect();
			pen.drawImage(drawn, box.x, box.y, box.width, box.height);
			fill(pen, glass, getComputedStyle(glass, "::after").backgroundColor);
		}
		fill(pen, el, getComputedStyle(el).backgroundColor);
	}
}

function fill(pen: CanvasRenderingContext2D, el: HTMLElement, color: string) {
	const { x, y, width, height } = el.getBoundingClientRect();
	const round = Number.parseFloat(getComputedStyle(el).borderTopLeftRadius);
	pen.fillStyle = color;
	pen.beginPath();
	pen.roundRect(x, y, width, height, Math.min(round, height / 2));
	pen.fill();
}

/** Paints the words and the drawings of a label where the page has them, in the colour they get under the drop. */
function paintLabel(
	pen: CanvasRenderingContext2D,
	label: HTMLElement,
	color: string,
) {
	const { x, y, width, height } = label.getBoundingClientRect();
	const [middle, center] = [x + width / 2, y + height / 2];
	pen.save();
	pen.translate(middle, center);
	pen.scale(MAGNIFY, MAGNIFY);
	pen.translate(-middle, -center);
	pen.fillStyle = color;
	for (const svg of label.querySelectorAll("svg")) {
		const { x, y, width } = svg.getBoundingClientRect();
		pen.save();
		pen.translate(x, y);
		pen.scale(
			width / svg.viewBox.baseVal.width,
			width / svg.viewBox.baseVal.width,
		);
		for (const path of svg.querySelectorAll("path")) {
			pen.fill(new Path2D(path.getAttribute("d") ?? ""));
		}
		pen.restore();
	}
	const { font, letterSpacing } = getComputedStyle(label);
	pen.font = font;
	pen.letterSpacing = letterSpacing;
	const texts = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	while (texts.nextNode()) {
		const text = texts.currentNode.textContent ?? "";
		range.selectNodeContents(texts.currentNode);
		const { x, y, height } = range.getBoundingClientRect();
		const { fontBoundingBoxAscent, fontBoundingBoxDescent } =
			pen.measureText(text);
		const slack = height - fontBoundingBoxAscent - fontBoundingBoxDescent;
		pen.fillText(text, x, y + slack / 2 + fontBoundingBoxAscent);
	}
	pen.restore();
}
