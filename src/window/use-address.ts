import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";
import { type Address, isAt } from "./view";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** The window wrote this entry itself. "over" means that closing what it shows can go back. */
		window?: "over" | "here";
	}
}

/** For a change of the address that the window makes itself. Any other one counts as the back button, and shows the view of that address again. */
export const OVER = { state: { window: "over" } } as const;
export const IN_PLACE = { replace: true, state: true } as const;

/** Safari refuses more than 100 changes of the address in 10 seconds. A held arrow key makes 30 a second. */
const PAUSE = 250;

/** Keeps the address in step with the window, and the window with the back button. */
export function useAddress(
	/** Null while something else decides about the address. */
	address: Address | null,
	/** On a phone the details are up. Opening them is a step of its own, also when the address stays. */
	sheet: boolean,
	/** The address was changed by someone else: the back button, or a link. */
	onMove: (place: {
		pathname: string;
		search: Record<string, unknown>;
	}) => void,
) {
	const router = useRouter();
	const { history } = router;
	const jumped = useRef(false);
	const waiting = useRef<{ timer: Timer; go: () => void }>(null);

	const here = () => ({
		pathname: history.location.pathname,
		search: router.options.parseSearch(history.location.search),
	});
	const stopWaiting = () => {
		clearTimeout(waiting.current?.timer);
		waiting.current = null;
	};
	const go = (to: Address, replace: boolean) => {
		stopWaiting();
		if ((!replace && sheet) || !isAt(to, here())) {
			const now = history.location.state.window ?? "here";
			void router.navigate({
				...to,
				replace,
				resetScroll: false,
				state: { window: replace ? now : "over" },
			});
		}
	};
	const follow = useEffectEvent(() => {
		const jump = jumped.current;
		jumped.current = false;
		if (jump) {
			// So that going back finds what was typed.
			waiting.current?.go();
		}
		stopWaiting();
		if (!address) {
			return;
		}
		if (jump) {
			go(address, false);
		} else {
			const later = () => go(address, true);
			waiting.current = { timer: setTimeout(later, PAUSE), go: later };
		}
	});
	const key = JSON.stringify([address, sheet]);
	useEffect(() => follow(), [key]);

	const moved = useEffectEvent(() => {
		stopWaiting();
		onMove(here());
	});
	useEffect(() => {
		const stop = history.subscribe(({ location, action }) => {
			const isOwn =
				!!location.state.window && /^(PUSH|REPLACE)$/.test(action.type);
			if (!isOwn) {
				moved();
			}
		});
		return () => {
			stop();
			stopWaiting();
		};
	}, [history]);

	return {
		/** What happens next is a step that the back button undoes. */
		jump: () => {
			jumped.current = true;
			// It may change nothing, and then the next change is no step.
			setTimeout(() => {
				jumped.current = false;
			}, 100);
		},
		/** The same address once more, for a step that has none of its own. */
		again: () => {
			waiting.current?.go();
			history.push(history.location.href, { window: "over" });
		},
		/** Goes back to what was there before, when that is still the window. */
		back: () => {
			const over = history.location.state.window === "over";
			if (over) {
				history.back();
			}
			return over;
		},
	};
}

type Timer = ReturnType<typeof setTimeout>;
