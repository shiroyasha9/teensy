import {
	type RefObject,
	useEffect,
	useEffectEvent,
	useLayoutEffect,
	useRef,
} from "react";
import { pull, spring } from "@/ui/spring";
import { isPhone, usePhone } from "@/ui/use-phone";

/** A finger that leaves faster than this, in points per second, throws the sheet away. */
const FLICK = 450;
/** Without a flick, this much of the sheet has to be gone. */
const FAR = 0.4;

/** Moves the sheet by script, so that a finger can catch it at any moment. At rest it has no styles of its own. */
function makeSheet(
	sheet: HTMLElement,
	shade: HTMLElement,
	onThrown: () => void,
) {
	const still = matchMedia("(prefers-reduced-motion: reduce)");
	const stop = new AbortController();
	const { signal } = stop;
	const y = spring(0);
	/** How far down it is out of sight. */
	let height = 0;
	let frame = 0;
	let before = 0;
	let after: (() => void) | null = null;
	let touch: {
		id: number;
		x: number;
		y: number;
		from: number;
		time: number;
		slip: number;
		/** The finger stopped the sheet on its way. */
		caught: boolean;
		/** Unknown until the finger has shown whether it scrolls or drags. */
		drags?: boolean;
	} | null = null;

	const halt = () => {
		cancelAnimationFrame(frame);
		frame = 0;
	};
	const draw = () => {
		sheet.style.transform = `translateY(${y.at}px)`;
		shade.style.opacity = String(Math.min(1, 1 - y.at / height));
	};
	/** A button sent it away, perhaps to delete something, so nothing may stop it any more. */
	const isSent = () => !!after && after !== onThrown;
	const rest = () => {
		halt();
		// Closed some other way before it was out of sight.
		const run = isSent() ? after : null;
		after = null;
		touch = null;
		Object.assign(y, spring(0));
		sheet.style.transform = "";
		shade.style.opacity = "";
		run?.();
	};
	const arrive = () => {
		halt();
		const run = after;
		after = null;
		if (run) {
			// Stays out of sight until React has hidden it.
			y.at = height;
			draw();
			run();
		} else {
			rest();
		}
	};
	const step = (now: number) => {
		const seconds = Math.min(0.034, (now - before) / 1000);
		before = now;
		const there = pull(y, seconds, after ? 280 : 330, 32);
		draw();
		if (there || (after && y.at >= height - 1)) {
			arrive();
		} else {
			frame = requestAnimationFrame(step);
		}
	};
	const go = (to: number) => {
		y.to = to;
		if (still.matches) {
			arrive();
		} else if (!frame) {
			before = performance.now();
			frame = requestAnimationFrame(step);
		}
	};
	const measure = () => {
		const room = sheet.offsetParent?.clientHeight ?? innerHeight;
		height = room - sheet.offsetTop + 24;
	};
	const hideKeyboard = () => {
		if (sheet.contains(document.activeElement)) {
			(document.activeElement as HTMLElement).blur();
		}
	};
	const leave = (then: () => void) => {
		if (isSent()) {
			return;
		}
		hideKeyboard();
		touch = null;
		measure();
		after = then;
		go(height);
	};

	const onStart = (e: TouchEvent) => {
		const [finger] = e.changedTouches;
		const target = e.target as HTMLElement;
		if (
			touch ||
			!finger ||
			!isPhone() ||
			isSent() ||
			!sheet.closest("[data-shown=sheet]") ||
			target.closest("input, select, textarea")
		) {
			return;
		}
		// The end of a touch goes to where it began, also when React has removed that from the sheet.
		target.addEventListener("touchend", onEnd, { signal });
		target.addEventListener("touchcancel", onEnd, { signal });
		if (!frame) {
			measure();
		}
		// In its last points it looks still, so a touch there is not a catch.
		const caught = !!frame && y.at > 4;
		if (caught) {
			halt();
			y.speed = 0;
		}
		touch = {
			id: finger.identifier,
			x: finger.clientX,
			y: finger.clientY,
			from: y.at,
			time: e.timeStamp,
			// A finger that taps a button slips a little.
			slip: target.closest("button, a") ? 6 : 2,
			caught,
		};
	};
	const canDrag = (target: EventTarget | null) => {
		const scroller = (target as Element).closest("[data-scroller]");
		return !scroller || scroller.scrollTop <= 0;
	};
	const onMove = (e: TouchEvent) => {
		const finger = [...e.changedTouches].find(
			(t) => t.identifier === touch?.id,
		);
		if (!touch || !finger) {
			return;
		}
		if (touch.drags === undefined) {
			const across = Math.abs(finger.clientX - touch.x);
			const down = finger.clientY - touch.y;
			if (Math.max(across, Math.abs(down)) < touch.slip) {
				return;
			}
			// Not cancelable means that the browser is scrolling with it already.
			touch.drags =
				touch.caught || (down > across && e.cancelable && canDrag(e.target));
			if (touch.drags) {
				halt();
				touch.y = finger.clientY;
				touch.from = y.at;
			}
		}
		if (!touch.drags) {
			return;
		}
		// Or the browser takes the finger to scroll.
		if (e.cancelable) {
			e.preventDefault();
		}
		const to = touch.from + finger.clientY - touch.y;
		const at = to > 0 ? to : to * 0.14;
		const passed = Math.max(1, e.timeStamp - touch.time);
		y.speed = y.speed * 0.3 + ((at - y.at) / passed) * 700;
		touch.time = e.timeStamp;
		y.at = at;
		draw();
	};
	const onEnd = (e: TouchEvent) => {
		if (
			!touch ||
			![...e.changedTouches].some((t) => t.identifier === touch?.id)
		) {
			return;
		}
		const { drags, time, caught } = touch;
		touch = null;
		if (!drags) {
			if (caught) {
				go(after ? height : 0);
			}
			return;
		}
		// It lay still under the finger before it was let go.
		if (e.timeStamp - time > 80) {
			y.speed = 0;
		}
		const thrown = y.speed > FLICK;
		const far = y.at > sheet.offsetHeight * FAR && y.speed > -100;
		if (e.type === "touchend" && (thrown || far)) {
			hideKeyboard();
			after = onThrown;
			go(height);
		} else {
			after = null;
			go(0);
		}
	};

	sheet.addEventListener("touchstart", onStart, { signal, passive: true });
	sheet.addEventListener("touchmove", onMove, { signal, passive: false });
	document.addEventListener(
		"visibilitychange",
		// Nothing moves in the background, and what was asked for has to happen.
		() => document.hidden && after && arrive(),
		{ signal },
	);
	return {
		rise() {
			measure();
			after = null;
			y.at = height;
			y.speed = 0;
			if (!still.matches) {
				draw();
			}
			go(0);
		},
		leave,
		rest,
		destroy() {
			stop.abort();
			rest();
		},
	};
}

/** On a phone, lets a panel come up from the bottom edge and go back there. `onClose` runs once it is out of sight. */
export function useSheet(
	sheet: RefObject<HTMLElement | null>,
	/** Darkens what is behind it. */
	shade: RefObject<HTMLElement | null>,
	open: boolean,
	onClose: () => void,
) {
	const phone = usePhone();
	const mover = useRef<ReturnType<typeof makeSheet>>(null);
	const wasOpen = useRef(open);
	const onThrown = useEffectEvent(onClose);
	useEffect(() => {
		// Elsewhere its touch listener would hold up the scrolling.
		if (phone && sheet.current && shade.current) {
			mover.current = makeSheet(sheet.current, shade.current, () => onThrown());
		}
		return () => {
			mover.current?.destroy();
			mover.current = null;
		};
	}, [phone, sheet, shade]);
	useLayoutEffect(() => {
		if (open && !wasOpen.current && isPhone()) {
			// Or the keyboard of the search field stays, over the sheet.
			if (document.activeElement instanceof HTMLElement) {
				document.activeElement.blur();
			}
			mover.current?.rise();
		} else if (!open) {
			mover.current?.rest();
		}
		wasOpen.current = open;
	}, [open]);
	/** Takes the sheet away, then runs `then`, which has to close it. */
	return (then: () => void) => {
		if (open && mover.current && isPhone()) {
			mover.current.leave(then);
		} else {
			then();
		}
	};
}
