import { useState } from "react";
import { chatName, plural, pretty } from "@/links/format";
import { aliasProblem, newAlias, readInput } from "@/links/rules";
import {
	FROSTS,
	type Frost,
	WALLPAPERS,
	type Wallpaper,
	wallpaperUrl,
} from "@/look/look";
import { Hand } from "@/ui/hand";
import { Figure, Flow, Segments } from "./figure";
import { Sticker, type StickerProps } from "./sticker";

const DROP =
	"M50 6C56 20 86 42 86 66C86 86 70 98 50 98C30 98 14 86 14 66C14 42 44 20 50 6Z";

/** The drop of glass that marks a tab. */
export const Drop = (props: StickerProps) => (
	<Sticker viewBox="0 -4 100 112" cut={<path d={DROP} />} {...props}>
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={DROP} className="s-sky" />
			<path
				d="M24 68C24 54 34 42 41 33"
				className="s-line-white"
				strokeWidth="6"
			/>
			<circle cx="40" cy="67" r="4.5" className="s-dot" />
			<circle cx="62" cy="67" r="4.5" className="s-dot" />
			<path d="M45 77C48 82 54 82 57 77" className="s-line-ink" />
			<path
				d="M29 77L33 77M69 77L73 77"
				className="s-line-pink"
				strokeWidth="5"
			/>
		</g>
	</Sticker>
);

const ARM = "M50 50L50 8M50 26L38 15M50 26L62 15M50 38L42 31M50 38L58 31";

/** Six equal arms, like any honest snowflake. */
export const Snowflake = (props: StickerProps) => {
	const arms = [0, 60, 120, 180, 240, 300].map((turn) => (
		<path key={turn} d={ARM} transform={`rotate(${turn} 50 50)`} fill="none" />
	));
	return (
		<Sticker viewBox="-6 -6 112 112" cut={arms} {...props}>
			<g strokeLinecap="round" strokeLinejoin="round">
				<g className="s-line-ice-edge" strokeWidth="11">
					{arms}
				</g>
				<g className="s-line-ice" strokeWidth="5.5">
					{arms}
				</g>
			</g>
		</Sticker>
	);
};

const RETIRED = ["/multiple", "/wa", "/teensies", "/login"];

/** The pages that one field replaced, struck out. */
export const Retired = () => (
	<div aria-hidden="true" className="retired">
		{RETIRED.map((path, i) => {
			const width = 34 + path.length * 11.5;
			return (
				<Sticker
					key={path}
					width={width * 0.92}
					tilt={[-5, 4, -2, 6][i]}
					viewBox={`-6 -6 ${width + 12} 52`}
					cut={<rect width={width} height="40" rx="9" />}
				>
					<rect
						width={width}
						height="40"
						rx="9"
						strokeWidth="3"
						className={i % 2 ? "s-yellow" : "s-paper"}
					/>
					<path
						d={`M10 24C${width * 0.3} 14 ${width * 0.6} 30 ${width - 10} 17`}
						className="s-line-red"
						strokeWidth="4"
						strokeLinecap="round"
					/>
					<text
						x={width / 2}
						y="27"
						fontSize="19"
						fontWeight="650"
						className="s-epitaph"
					>
						{path}
					</text>
				</Sticker>
			);
		})}
	</div>
);

const LONG =
	"https://www.example.com/shop/winter/hats/2026/the-blue-one-with-the-pom-pom?size=medium&colour=blue&from=newsletter&campaign=december&page=2#reviews";

/** The logo, doing its job. */
export function Pinch() {
	const [alias, setAlias] = useState("zumikvol");
	const [presses, setPresses] = useState(0);
	const short = presses % 2 === 1;
	const pinch = () => {
		if (presses > 0 && !short) {
			setAlias(newAlias());
		}
		setPresses(presses + 1);
	};
	return (
		<Figure className="pinch">
			<div data-short={short}>
				<p aria-hidden={short}>{LONG}</p>
				<p aria-hidden={!short}>
					teensy.tech/<b>{alias}</b>
				</p>
			</div>
			<button type="button" onClick={pinch}>
				<Hand pinch={short} className="size-14" />
				{short ? "Let go" : "Pinch it"}
			</button>
		</Figure>
	);
}

const EXAMPLES = [
	{ name: "A link", text: "https://example.com/recipes/lemon-cake" },
	{ name: "A name and a link", text: "cake https://example.com/lemon-cake" },
	{
		name: "Three links",
		text: "example.com/one example.com/two example.com/three",
	},
	{ name: "A phone number", text: "+91 98765 43210" },
	{ name: "A word", text: "cake" },
];

/** What the field at the top of the window would do with a text. */
function answer(text: string) {
	const typed = readInput(text);
	switch (typed.kind) {
		case "empty":
			return ["Nothing yet", "Type something, or pick one above."];
		case "refused":
			return ["No short link for this", typed.why];
		case "many":
			return [
				plural(typed.urls.length, "short link"),
				typed.urls.map(pretty).join(", "),
			];
		case "phone":
			return [chatName(typed.number), "Opens without saving the number."];
		case "words":
			return [
				"A search",
				`Looks for “${typed.text}” in your links and in the commands.`,
			];
		case "url":
			return [
				(typed.alias && aliasProblem(typed.alias)) ||
					`teensy.tech/${typed.alias ?? "zumikvol"}`,
				`Goes to ${pretty(typed.url)}`,
			];
	}
}

/** The real reader of the field at the top of the window, without the part that saves. */
export function OneField() {
	const [text, setText] = useState(EXAMPLES[0]?.text ?? "");
	const [title, detail] = answer(text);
	return (
		<Figure caption="This one saves nothing. The real one is at the top of the window.">
			<div className="field-demo">
				<div role="group" aria-label="Examples">
					{EXAMPLES.map((example) => (
						<button
							key={example.name}
							type="button"
							aria-pressed={text === example.text}
							onClick={() => setText(example.text)}
						>
							{example.name}
						</button>
					))}
				</div>
				<input
					aria-label="Something to paste"
					placeholder="Paste a link"
					value={text}
					autoComplete="off"
					spellCheck={false}
					onChange={(e) => setText(e.target.value)}
				/>
				<p aria-live="polite">
					<strong>{title}</strong>
					{detail}
				</p>
			</div>
		</Figure>
	);
}

/** Where the visitor leaves, in the old order of things and in the new one. */
export const LeaveFirst = () => (
	<Figure caption="Purple is the moment the visitor is on their way.">
		<div className="flows">
			<Flow
				title="Version 7"
				steps={[
					{ text: "Click" },
					{ text: "Fetch the link and every visit it ever had" },
					{ text: "Save the new visit" },
					{ text: "Save it again, in the grand total" },
					{ text: "Off you go", kind: "out" },
				]}
			/>
			<Flow
				title="Version 8"
				steps={[
					{ text: "Click" },
					{ text: "Fetch the link" },
					{ text: "Off you go", kind: "out" },
					{ text: "Save the new visit" },
				]}
			/>
		</div>
	</Figure>
);

/** A small window to dress up. The look of the app itself stays as it is. */
export function LookDemo() {
	const [wallpaper, setWallpaper] = useState<Wallpaper>("lagoon");
	const [frost, setFrost] = useState<Frost>("clear");
	return (
		<Figure
			className="look-demo"
			caption="This only changes the picture. Your own settings are under Appearance."
		>
			<div style={{ backgroundImage: `url(${wallpaperUrl(wallpaper, true)})` }}>
				<Hand />
				<p data-frost-level={frost} className="glass-edge">
					teensy.tech/zumikvol
				</p>
			</div>
			<Segments
				label="Wallpaper"
				names={WALLPAPERS}
				now={wallpaper}
				onPick={setWallpaper}
			/>
			<Segments label="Glass" names={FROSTS} now={frost} onPick={setFrost} />
		</Figure>
	);
}
