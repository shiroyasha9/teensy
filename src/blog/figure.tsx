import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { cn } from "@/ui/cn";
import { Droplet } from "@/ui/droplet";

/** Something to look at or play with, and a line under it. */
export const Figure = ({
	caption,
	plain,
	className,
	children,
}: {
	caption?: ReactNode;
	/** Without the box around it. */
	plain?: boolean;
	className?: string;
	children: ReactNode;
}) => (
	<figure className="figure">
		<div className={cn(!plain && "figure-box", className)}>{children}</div>
		{caption && <figcaption>{caption}</figcaption>}
	</figure>
);

/** A real screenshot. It opens in full size, because the pane is too narrow to read it. */
export const Shot = ({
	src,
	alt,
	width,
	height,
	caption,
}: {
	src: string;
	alt: string;
	width: number;
	height: number;
	caption: ReactNode;
}) => (
	<Figure plain caption={caption}>
		<a href={src} target="_blank" rel="noopener" className="shot">
			<img
				src={src}
				alt={alt}
				width={width}
				height={height}
				loading="lazy"
				decoding="async"
			/>
		</a>
	</Figure>
);

/** What happens between a click and the page, from top to bottom. */
export const Flow = ({
	title,
	steps,
}: {
	title: string;
	/** `out` is the step where the visitor leaves. `none` leaves a gap where the other flow has a step. */
	steps: { text: ReactNode; kind?: "out" | "extra" | "none" }[];
}) => (
	<div className="flow">
		<p>{title}</p>
		<ol>
			{steps.map(({ text, kind }, i) => (
				// oxlint-disable-next-line react/no-array-index-key -- the steps never change
				<li key={i} data-kind={kind} aria-hidden={kind === "none"}>
					{text}
				</li>
			))}
		</ol>
	</div>
);

/** The drop of glass from Appearance, for the demos. */
export const Segments = <T extends string>({
	label,
	names,
	now,
	onPick,
}: {
	label: string;
	names: Record<T, string>;
	now: T;
	onPick: (value: T) => void;
}) => (
	<Droplet
		at={Object.keys(names).indexOf(now)}
		role="group"
		aria-label={label}
		className="rounded-full bg-hover p-[3px] inset-ring inset-ring-line"
	>
		{(Object.entries(names) as [T, string][]).map(([value, name]) => (
			<button
				key={value}
				type="button"
				aria-pressed={value === now}
				onClick={() => onPick(value)}
				data-drop-item
				className="h-9 flex-1 rounded-full font-medium text-dim aria-pressed:text-ink max-phone:h-11"
			>
				{name}
			</button>
		))}
	</Droplet>
);

/** One line about something that has changed after an old post. */
export const Since = ({ children }: { children: ReactNode }) => (
	<div className="since">{children}</div>
);

/** Turns true once, when the element comes into view. */
export function useSeen(ref: RefObject<Element | null>) {
	const [seen, setSeen] = useState(false);
	useEffect(() => {
		if (!ref.current) {
			return undefined;
		}
		const watch = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) {
					setSeen(true);
					watch.disconnect();
				}
			},
			{ threshold: 0.6 },
		);
		watch.observe(ref.current);
		return () => watch.disconnect();
	}, [ref]);
	return seen;
}
