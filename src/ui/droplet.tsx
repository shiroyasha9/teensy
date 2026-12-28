import { type ComponentProps, useEffect, useRef } from "react";
import { cn } from "./cn";
import { makeDrop } from "./drop";

/** Puts a drop of liquid glass on one of the items inside it. Each item needs `data-drop-item` and does its own click. */
export function Droplet({
	at,
	className,
	children,
	...props
}: ComponentProps<"div"> & {
	/** The number of the marked item, from 0. -1 marks none. */
	at: number;
}) {
	const track = useRef<HTMLDivElement>(null);
	const thumb = useRef<HTMLSpanElement>(null);
	const drop = useRef<ReturnType<typeof makeDrop>>(null);
	useEffect(() => {
		if (track.current && thumb.current) {
			drop.current = makeDrop(track.current, thumb.current);
		}
		return () => drop.current?.destroy();
	}, []);
	useEffect(() => drop.current?.choose(at), [at]);
	return (
		<div
			ref={track}
			className={cn(
				"relative isolate flex touch-pan-y select-none [--held:var(--pop-ink)]",
				className,
			)}
			{...props}
		>
			<span ref={thumb} hidden aria-hidden="true" className="drop glass-edge" />
			{children}
		</div>
	);
}
