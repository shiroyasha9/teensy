import { type RefObject, useLayoutEffect, useRef } from "react";

const onEnd = ({ target, currentTarget }: AnimationEvent) => {
	// What moves inside it tells it too.
	if (target === currentTarget && target instanceof HTMLElement) {
		target.classList.remove("animate-glide");
		target.style.removeProperty("--glide");
		target.removeEventListener("animationend", onEnd);
	}
};

/** Moves apart: a card of the phone moves as a whole, and its rows only inside it. */
const parts = (list: Element) =>
	[...list.querySelectorAll<HTMLElement>("section, li")].filter((el) =>
		el.checkVisibility(),
	);

const spot = (el: Element, home: Element) => {
	const { left, top } = el.getBoundingClientRect();
	const from = home.getBoundingClientRect();
	return { left: left - from.left, top: top - from.top };
};

/**
 * Remembers where everything in `list` is. The function it gives lets what stayed slide from there to its new place.
 * It is an animation of the style sheet, because the glass follows only those.
 */
function remember(list: HTMLElement) {
	const homeOf = (el: Element) => el.parentElement?.closest("section") ?? list;
	const before = new Map(
		parts(list).map((el) => [el, spot(el, homeOf(el))] as const),
	);
	return () => {
		const now = parts(list);
		for (const el of now) {
			// It may still slide from the last time, and would not start again.
			el.classList.remove("animate-glide");
		}
		const moves = now.map((el) => {
			const was = before.get(el);
			const is = spot(el, homeOf(el));
			return { el, x: was && was.left - is.left, y: was && was.top - is.top };
		});
		for (const { el, x, y } of moves) {
			if (!(x || y)) {
				continue;
			}
			el.style.setProperty("--glide", `${x}px ${y}px`);
			el.classList.add("animate-glide");
			el.addEventListener("animationend", onEnd);
		}
	};
}

/** Call what it gives right before something leaves the list. Once `items` has changed, the rest slides together. */
export function useGlide(list: RefObject<HTMLElement | null>, items: unknown) {
	const slide = useRef<(() => void) | null>(null);
	useLayoutEffect(() => {
		slide.current?.();
		slide.current = null;
	}, [items]);
	return () => {
		slide.current = list.current && remember(list.current);
	};
}
