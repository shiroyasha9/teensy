import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string; undo?: () => void };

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

export function toast(text: string, undo?: () => void) {
	lastId += 1;
	const id = lastId;
	set([...toasts.slice(-1), { id, text, undo }]);
	setTimeout(() => close(id), undo ? 7000 : 2600);
}

function subscribe(tell: () => void) {
	listeners.add(tell);
	return () => listeners.delete(tell);
}

export function Toaster() {
	const all = useSyncExternalStore(
		subscribe,
		() => toasts,
		() => NONE,
	);
	return (
		<div
			role="status"
			className="pointer-events-none fixed bottom-10 left-1/2 z-50 grid w-[min(420px,calc(100vw-32px))] -translate-x-1/2 gap-2 max-phone:bottom-[calc(80px+env(safe-area-inset-bottom))]"
		>
			{all.map(({ id, text, undo }) => (
				<div
					key={id}
					className="pointer-events-auto mx-auto flex w-fit translate-y-0 items-center gap-4 rounded-[14px] bg-ink px-4 py-3 text-[15px] leading-snug wrap-anywhere text-on-ink opacity-100 transition-[opacity,transform] duration-300 ease-out starting:translate-y-full starting:opacity-0"
				>
					{text}
					{undo && (
						<button
							type="button"
							className="-mx-1 -my-1.5 px-1 py-1.5 font-semibold underline underline-offset-3 max-phone:min-h-11"
							onClick={() => {
								close(id);
								undo();
							}}
						>
							Undo
						</button>
					)}
				</div>
			))}
		</div>
	);
}
