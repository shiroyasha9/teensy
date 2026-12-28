import type { LiquidGlass } from "apple-liquid-glass-webgl";

type Picture = HTMLImageElement | HTMLCanvasElement;
/** The wallpaper as it is now, and the same one blurred. */
type Behind = Record<"sharp" | "soft", Picture>;

let behind: Behind | null = null;
let live = false;
const panes = new Set<LiquidGlass>();
let firstPicture: (() => void) | undefined;
/** Glass that starts earlier would be drawn black. */
export const pictureReady = new Promise<void>((resolve) => {
	firstPicture = resolve;
});

/** While the wallpaper moves the glass follows each frame, at one pixel per point to keep up. */
const pace = () => ({ live, maxDpr: live ? 1 : 2 });

export function showBehindGlass(pictures: Behind, moving = false) {
	behind = pictures;
	live = moving;
	firstPicture?.();
	for (const glass of panes) {
		glass.update(pace());
	}
}

// The glass library blurs and draws every piece again on each frame of any scroll or transition around one.
// Here only the pieces that moved are drawn again. Its listeners come after these on the way to the element.
if (!import.meta.env.SSR) {
	const redraw = (inside: EventTarget | null) => {
		for (const glass of panes) {
			if (inside instanceof Element && inside.contains(glass.element)) {
				glass.refresh();
			}
		}
	};
	const early = { capture: true, passive: true };
	addEventListener(
		"scroll",
		(e) => {
			if (e.target instanceof Element) {
				e.stopImmediatePropagation();
				redraw(e.target);
			}
		},
		early,
	);
	addEventListener("transitionrun", (e) => e.stopImmediatePropagation(), early);
	addEventListener(
		"transitionend",
		(e) =>
			e instanceof TransitionEvent &&
			e.propertyName === "transform" &&
			redraw(e.target),
		early,
	);
}

/** Keeps a piece of glass on the current wallpaper until the returned function runs. */
export function followWallpaper(glass: LiquidGlass) {
	panes.add(glass);
	glass.update(pace());
	return () => {
		panes.delete(glass);
	};
}

/** Paints the wallpaper where it is on the page, like object-fit: cover does. */
export const painter =
	(kind: keyof Behind) => (pen: CanvasRenderingContext2D) => {
		const picture = behind?.[kind];
		if (!picture) {
			return;
		}
		const isImage = picture instanceof HTMLImageElement;
		const width = isImage ? picture.naturalWidth : picture.width;
		const height = isImage ? picture.naturalHeight : picture.height;
		const { clientWidth, clientHeight } = document.documentElement;
		const zoom = Math.max(clientWidth / width, clientHeight / height);
		const [w, h] = [width * zoom, height * zoom];
		pen.imageSmoothingQuality = "high";
		pen.drawImage(picture, (clientWidth - w) / 2, (clientHeight - h) / 2, w, h);
	};
