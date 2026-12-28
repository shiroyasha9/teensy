import { placeLens, warmLens } from "./lens";
import { pull, spring } from "./spring";

type Slot = { x: number; width: number };

/** How far the pointer moves before a press is a drag. */
const DRAG_FROM = 4;
/** While held, the drop is this much larger than its slot. */
const GROW = { width: 12, height: 14 };
const clamp = (n: number, min: number, max: number) =>
	Math.min(max, Math.max(min, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The drop of glass that marks one of the items in `track`. Press it and it swells into a lens, drag it and it follows,
 * let go and it clicks the item it is on. A plain click stays a plain click.
 */
export function makeDrop(track: HTMLElement, thumb: HTMLElement) {
	const items = () => [
		...track.querySelectorAll<HTMLElement>("[data-drop-item]"),
	];
	const still = matchMedia("(prefers-reduced-motion: reduce)");
	let chosen = -1;
	let slots: Slot[] = [];
	let lens: ReturnType<typeof placeLens> = null;
	let frame = 0;
	let before = 0;
	let settling = 0;
	let press: { id: number; x: number; grip: number; dragged: boolean } | null =
		null;
	/** Where the drop is, counted in items, so 1.5 is halfway between the second and the third. */
	const place = spring(0);
	const held = spring(0);

	const measure = () => {
		slots = items().map((el) => ({ x: el.offsetLeft, width: el.offsetWidth }));
	};
	const slotAt = (at: number): Slot => {
		const i = clamp(Math.floor(at), 0, slots.length - 1);
		const a = slots[i] ?? { x: 0, width: 0 };
		const b = slots[i + 1] ?? a;
		const t = clamp(at - i, 0, 1);
		return { x: mix(a.x, b.x, t), width: mix(a.width, b.width, t) };
	};
	const middle = (s: Slot) => s.x + s.width / 2;
	/** The place whose middle is `x` points into the track. */
	const placeAt = (x: number) => {
		const next = slots.findIndex((s) => middle(s) > x);
		if (next === 0) {
			return 0;
		}
		const a = slots[next - 1];
		const b = slots[next];
		return a && b
			? next - 1 + (x - middle(a)) / (middle(b) - middle(a))
			: slots.length - 1;
	};

	const draw = () => {
		const slot = slotAt(place.at);
		const height = track.clientHeight;
		const inset = track.querySelector<HTMLElement>("[data-drop-item]");
		const rest = inset?.offsetHeight ?? height;
		// A drop in motion gets longer and flatter.
		const rush = clamp(Math.abs(place.speed) / 14, 0, 1) * held.at;
		const width = slot.width + (GROW.width + rush * 18) * held.at;
		const tall = rest + (GROW.height - rush * 8) * held.at;
		const box = {
			x: middle(slot) - width / 2,
			y: (height - tall) / 2,
			width,
			height: tall,
		};
		thumb.style.transform = `translate(${box.x}px, ${box.y}px)`;
		thumb.style.width = `${box.width}px`;
		thumb.style.height = `${box.height}px`;
		const seen = lens ? clamp(held.at * 2.5, 0, 1) : 0;
		thumb.style.setProperty("--rest", String(1 - seen));
		lens?.draw(box, seen);
	};
	const step = (now: number) => {
		const seconds = Math.min(0.034, (now - before) / 1000);
		before = now;
		const there = pull(place, seconds, press ? 620 : 380, press ? 40 : 30);
		const calm = pull(held, seconds, 460, press ? 26 : 34);
		draw();
		if (there && calm && !press) {
			frame = 0;
			lens?.remove();
			lens = null;
		} else {
			frame = requestAnimationFrame(step);
		}
	};
	const go = () => {
		if (!frame) {
			before = performance.now();
			frame = requestAnimationFrame(step);
		}
	};
	const jump = () => {
		measure();
		place.at = place.to;
		place.speed = 0;
		draw();
	};
	const settle = () => {
		if (chosen >= 0 && !press) {
			place.to = chosen;
			go();
		}
	};

	const onDown = (e: PointerEvent) => {
		if (press || chosen < 0 || e.button !== 0 || e.metaKey || e.ctrlKey) {
			return;
		}
		measure();
		const x = e.clientX - track.getBoundingClientRect().left;
		const under = Math.round(placeAt(x));
		// Taken by the middle when it has to come to the finger, by where it was touched otherwise.
		const grip = under === chosen ? x - middle(slotAt(place.at)) : 0;
		press = { id: e.pointerId, x: e.clientX, grip, dragged: false };
		if (still.matches) {
			return;
		}
		lens ??= placeLens(track, items());
		place.to = under;
		held.to = 1;
		go();
	};
	const onMove = (e: PointerEvent) => {
		if (press?.id !== e.pointerId) {
			return;
		}
		press.dragged ||= Math.abs(e.clientX - press.x) > DRAG_FROM;
		if (press.dragged) {
			const x = e.clientX - track.getBoundingClientRect().left;
			place.to = placeAt(x - press.grip);
			go();
		}
	};
	const onUp = (e: PointerEvent) => {
		if (press?.id !== e.pointerId) {
			return;
		}
		const { dragged } = press;
		press = null;
		held.to = 0;
		if (e.type === "pointercancel") {
			settle();
			return;
		}
		if (dragged) {
			// The browser may add a click of its own, on whatever the drag began.
			const stop = (click: MouseEvent) => {
				if (click.isTrusted) {
					click.stopPropagation();
					click.preventDefault();
				}
			};
			addEventListener("click", stop, { capture: true });
			setTimeout(() => removeEventListener("click", stop, true));
			place.to = Math.round(place.to);
			items()[place.to]?.click();
		}
		// What was clicked may not have moved the choice, such as a page that opens in a new tab.
		settling = window.setTimeout(settle, 200);
		go();
	};

	const stop = new AbortController();
	const { signal } = stop;
	track.addEventListener("pointerenter", warmLens, { signal });
	track.addEventListener("pointerdown", onDown, { signal });
	track.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
	addEventListener("pointermove", onMove, { signal });
	addEventListener("pointerup", onUp, { signal });
	addEventListener("pointercancel", onUp, { signal });
	const resized = new ResizeObserver(jump);
	resized.observe(track);

	return {
		/** Marks another item, or none with -1. It slides there, except the first time. */
		choose(index: number) {
			const first = chosen < 0;
			chosen = index;
			thumb.hidden = index < 0;
			if (press || index < 0) {
				return;
			}
			place.to = index;
			if (first || still.matches) {
				jump();
			} else {
				go();
			}
		},
		destroy() {
			stop.abort();
			resized.disconnect();
			clearTimeout(settling);
			cancelAnimationFrame(frame);
			lens?.remove();
		},
	};
}
