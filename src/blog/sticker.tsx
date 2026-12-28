import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { cn } from "@/ui/cn";

const between = (n: number, min: number, max: number) =>
	Math.min(Math.max(n, min), max);

/** Moves a sticker with the mouse or a pen, inside its post. A finger scrolls the page instead. */
function drag(down: PointerEvent<HTMLElement>) {
	const sticker = down.currentTarget;
	const post = sticker.closest("article");
	if (!post || down.pointerType === "touch" || down.button !== 0) {
		return;
	}
	down.preventDefault();
	sticker.setPointerCapture(down.pointerId);
	const room = post.getBoundingClientRect();
	const box = sticker.getBoundingClientRect();
	const [x = 0, y = 0] = (sticker.style.translate || "0")
		.split(" ")
		.map(Number.parseFloat);
	const move = (e: globalThis.PointerEvent) => {
		const dx = between(
			e.clientX - down.clientX,
			room.left - box.left,
			room.right - box.right,
		);
		const dy = between(
			e.clientY - down.clientY,
			room.top - box.top,
			room.bottom - box.bottom,
		);
		sticker.style.translate = `${x + dx}px ${y + dy}px`;
	};
	const drop = () => {
		sticker.removeEventListener("pointermove", move);
		sticker.removeEventListener("lostpointercapture", drop);
	};
	sticker.addEventListener("pointermove", move);
	sticker.addEventListener("lostpointercapture", drop);
}

export type StickerProps = {
	/** In pixels. The height follows from the drawing. */
	width?: number;
	/** In degrees. */
	tilt?: number;
	/** `side` lets the text flow around it. */
	className?: string;
};

/** A drawing with a white edge, like a sticker cut along its outline. Only for fun, so screen readers skip it. */
export const Sticker = ({
	width = 96,
	tilt = -6,
	className,
	viewBox,
	cut,
	children,
}: StickerProps & {
	viewBox: string;
	/** The outline of the drawing, which the white edge follows. */
	cut: ReactNode;
	children: ReactNode;
}) => (
	<span
		aria-hidden="true"
		onPointerDown={drag}
		style={{ "--width": `${width}px`, "--tilt": `${tilt}deg` } as CSSProperties}
		className={cn("sticker", className)}
	>
		<svg viewBox={viewBox}>
			<g className="sticker-cut">{cut}</g>
			{children}
		</svg>
	</span>
);
