import { type CSSProperties, useRef, useState } from "react";
import { withQuery } from "@/links/rules";
import { Button } from "@/ui/button";
import { Figure } from "./figure";
import before from "./shots/v4-1-form.webp";
import after from "./shots/v5-form.webp";
import { Sticker, type StickerProps } from "./sticker";

const LEMON =
	"M12 58C14 52 19 49 23 43C33 25 52 18 70 21C87 24 98 34 103 46C107 49 111 51 111 56C111 61 107 63 103 67C97 82 81 92 62 91C43 90 29 82 23 70C19 65 13 64 12 58Z";
const LEAF = "M64 21C66 7 80 0 97 5C94 19 80 27 64 21Z";

const LemonShape = () => (
	<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
		<path d={LEMON} className="s-lemon" />
		<path
			d="M31 45C38 34 48 28 60 28"
			className="s-line-white"
			strokeWidth="5"
		/>
		<path d={LEAF} className="s-leaf" />
		<path d="M70 18C76 14 82 11 89 9" className="s-line-leaf" />
		<path
			d="M29 46L99 46C99 60 93 67 82 67C72 67 67 61 66 53L62 53C61 61 56 67 46 67C35 67 29 60 29 46Z"
			className="s-ink"
		/>
		<path d="M38 52L44 60M76 52L82 60" className="s-line-white" />
		<path d="M54 76C60 80 68 80 74 75" className="s-line-ink" />
	</g>
);

/** The yellow of version 4, retired. */
export const Lemon = (props: StickerProps) => (
	<Sticker
		viewBox="-2 -8 126 112"
		cut={
			<>
				<path d={LEMON} />
				<path d={LEAF} />
			</>
		}
		{...props}
	>
		<LemonShape />
	</Sticker>
);

const WINGS =
	"M24 58C10 58 2 48 3 34C10 40 14 39 18 38C12 32 11 26 13 18C24 22 32 34 34 48ZM106 58C120 58 128 48 127 34C120 40 116 39 112 38C118 32 119 26 117 18C106 22 98 34 96 48Z";

/** A sign-in link that flies off. */
export const MagicLink = (props: StickerProps) => (
	<Sticker
		viewBox="-6 4 142 106"
		cut={
			<>
				<path d={WINGS} />
				<rect x="22" y="38" width="86" height="60" rx="8" />
			</>
		}
		{...props}
	>
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={WINGS} className="s-sky" />
			<rect x="22" y="38" width="86" height="60" rx="8" className="s-paper" />
			<path d="M25 94L53 68M105 94L77 68" className="s-line-paper" />
			<path d="M24 42L60 73Q65 77 70 73L106 42" className="s-paper" />
			<path
				d="M65 57L69.5 67L80 68L72 75L74.5 86L65 80L55.5 86L58 75L50 68L60.5 67Z"
				className="s-purple"
			/>
		</g>
	</Sticker>
);

/** A short link that hands its extra words to the address behind it. */
export function CarryOver() {
	const [words, setWords] = useState("shiroyasha9");
	const start = useRef<HTMLElement>(null);
	const end = useRef<HTMLElement>(null);
	const query = `?${new URLSearchParams({ q: words, type: "users" })}`;
	const open = () => {
		const from = start.current?.getBoundingClientRect();
		const to = end.current?.getBoundingClientRect();
		if (from && to && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
			end.current?.animate(
				{
					transform: [
						`translate(${from.x - to.x}px, ${from.y - to.y}px)`,
						"none",
					],
				},
				{ duration: 700, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
			);
		}
	};
	const landing = withQuery("https://github.com/search", query).slice(8);
	return (
		<Figure caption="This demo saves nothing and opens nothing.">
			<form
				className="carry"
				onSubmit={(e) => {
					e.preventDefault();
					open();
				}}
			>
				<label>
					Search for
					<input
						value={words}
						maxLength={24}
						autoComplete="off"
						spellCheck={false}
						onChange={(e) => setWords(e.target.value)}
					/>
				</label>
				<Button type="submit" look="quiet">
					Open it
				</Button>
				<p>
					Someone opens
					<span>
						teensy.tech/ghsearch<mark ref={start}>{query}</mark>
					</span>
				</p>
				<p>
					and lands on
					<span>
						{landing.slice(0, -query.length)}
						<mark ref={end}>{query}</mark>
					</span>
				</p>
			</form>
		</Figure>
	);
}

/** Version 4.1 on the left of the lemon, version 5 on the right. */
export function LemonSlider() {
	const [at, setAt] = useState(50);
	return (
		<Figure
			plain
			caption="Drag the lemon. Both pictures are real: I started versions 4.1 and 5 again on my own computer to take them."
		>
			<div className="slider" style={{ "--at": `${at}%` } as CSSProperties}>
				<img
					src={after}
					alt="The home page of version 5: black text on white, with purple for the logo and the button."
					width={1440}
					height={894}
					loading="lazy"
				/>
				<img
					src={before}
					alt="The home page of version 4.1: lemon yellow text on a gradient of purples."
					width={1440}
					height={894}
					loading="lazy"
				/>
				<input
					type="range"
					aria-label="How much of version 4.1 to show"
					value={at}
					onChange={(e) => setAt(e.target.valueAsNumber)}
				/>
				<span aria-hidden="true">
					<svg viewBox="-2 -8 126 112">
						<g className="sticker-cut">
							<path d={LEMON} />
							<path d={LEAF} />
						</g>
						<LemonShape />
					</svg>
				</span>
			</div>
		</Figure>
	);
}
