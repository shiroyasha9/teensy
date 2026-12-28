import { useSyncExternalStore } from "react";

type Action = { name: string; run: () => void };
type Toast = { id: number; text: string; action?: Action; undo: boolean };

const NONE: Toast[] = [];
let toasts = NONE;
let lastId = 0;
const listeners = new Set<() => void>();

function set(next: Toast[]) {
	toasts = next;
	for (const tell of listeners) {
		tell();
	}
}
const close = (id: number) => set(toasts.filter((t) => t.id !== id));

/** A function as the action is an undo, which ⌘Z runs too. */
export function toast(text: string, action?: Action | (() => void)) {
	lastId += 1;
	const id = lastId;
	const undo = typeof action === "function";
	set([
		...toasts.slice(-1),
		{
			id,
			text,
			action: undo ? { name: "Undo", run: action } : action,
			undo,
		},
	]);
	setTimeout(() => close(id), action ? 7000 : 2600);
}

/** Runs the "Undo" that is on screen now, if there is one. */
export function undoLast() {
	const last = toasts.findLast((t) => t.undo);
	if (last) {
		close(last.id);
		last.action?.run();
	}
	return !!last;
}

function subscribe(tell: () => void) {
	listeners.add(tell);
	return () => listeners.delete(tell);
}

/** Stands in the window, so that the messages keep clear of the tabs under it. */
export function Toaster() {
	const all = useSyncExternalStore(
		subscribe,
		() => toasts,
		() => NONE,
	);
	return (
		<div
			role="status"
			className="pointer-events-none absolute bottom-[18px] left-1/2 z-50 grid w-[min(400px,calc(100%-32px))] -translate-x-1/2 gap-2 max-narrow:bottom-[76px] max-phone:top-[calc(8px+env(safe-area-inset-top))] max-phone:bottom-auto"
		>
			{all.map(({ id, text, action }) => (
				<div
					key={id}
					className="glass-menu glass-edge pointer-events-auto relative mx-auto flex min-h-[46px] w-fit translate-y-0 items-center gap-4 rounded-[23px] px-[18px] py-2.5 text-[15px] leading-snug font-medium wrap-anywhere opacity-100 transition-[opacity,transform] duration-300 ease-out starting:translate-y-full starting:opacity-0 max-phone:starting:-translate-y-full"
				>
					{text}
					{action && (
						<button
							type="button"
							className="-mx-1 -my-1.5 px-1 py-1.5 font-semibold text-pop-ink max-phone:min-h-11"
							onClick={() => {
								close(id);
								action.run();
							}}
						>
							{action.name}
						</button>
					)}
				</div>
			))}
		</div>
	);
}
