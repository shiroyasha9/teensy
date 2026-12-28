import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Glass } from "@/look/glass";
import { IconButton } from "@/ui/button";

/** A release note over the whole window, with room to read. `onClose` runs once it is out of sight. */
export function Reader({
	version,
	onClose,
	children,
}: {
	version: string;
	onClose: () => void;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const pressedOutside = useRef(false);
	const scroller = useRef<HTMLDivElement>(null);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	useEffect(() => {
		// With the focus in the text, the arrow keys and the space bar scroll it.
		scroller.current?.focus();
		scroller.current?.scrollTo(0, 0);
	}, [version]);
	return (
		// oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Escape closes it too
		<dialog
			ref={dialog}
			aria-label={`Teensy ${version}`}
			onPointerDown={(e) => {
				pressedOutside.current = e.target === e.currentTarget;
			}}
			// Selecting text and letting go outside is a click out there too.
			onClick={(e) =>
				pressedOutside.current &&
				e.target === e.currentTarget &&
				e.currentTarget.close()
			}
			onClose={(e) => {
				const leaving = e.currentTarget.getAnimations();
				void Promise.allSettled(leaving.map((a) => a.finished)).then(onClose);
			}}
			className="reader glass-window glass-edge fixed isolate m-auto h-[min(1040px,calc(100dvh-32px))] max-h-none w-[min(1060px,calc(100vw-48px))] max-w-none overflow-hidden rounded-[26px] bg-transparent text-ink"
		>
			<Glass kind="pane" />
			<div
				ref={scroller}
				tabIndex={-1}
				className="h-full [scrollbar-width:none] overflow-y-auto overscroll-contain px-10 pt-12 pb-24 outline-0"
			>
				<div className="mx-auto max-w-[720px]">{children}</div>
			</div>
			<div className="glass-float glass-edge absolute top-[18px] right-[18px] rounded-full">
				<IconButton aria-label="Close" onClick={() => dialog.current?.close()}>
					<X size={18} />
				</IconButton>
			</div>
		</dialog>
	);
}
