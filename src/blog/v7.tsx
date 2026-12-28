import { type CSSProperties, useRef, useState } from "react";
import { Button } from "@/ui/button";
import { Figure, Flow, useSeen } from "./figure";
import { Sticker, type StickerProps } from "./sticker";

const LINK_LEFT =
	"M46 34L30 34C14 34 4 44 4 57C4 70 14 80 30 80L46 80L46 66L31 66C23 66 18 62 18 57C18 52 23 48 31 48L46 48Z";
const LINK_RIGHT =
	"M82 34L98 34C114 34 124 44 124 57C124 70 114 80 98 80L82 80L82 66L97 66C105 66 110 62 110 57C110 52 105 48 97 48L82 48Z";
const PLASTER =
	"M37 72L78 31Q84 25 90 31L93 34Q99 40 93 46L52 87Q46 93 40 87L37 84Q31 78 37 72Z";

/** A chain link with a plaster on it. */
export const Patched = (props: StickerProps) => (
	<Sticker
		viewBox="-6 14 140 86"
		cut={
			<>
				<path d={LINK_LEFT} />
				<path d={LINK_RIGHT} />
				<path d={PLASTER} />
			</>
		}
		{...props}
	>
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={LINK_LEFT} className="s-steel" />
			<path d={LINK_RIGHT} className="s-steel" />
			<path
				d="M14 50C17 44 23 41 30 41M88 41L98 41"
				className="s-line-white"
				strokeWidth="4"
			/>
			<path d={PLASTER} className="s-plaster" />
			<path d="M51 58L66 73M64 45L79 60" className="s-line-plaster" />
			<path
				d="M65 53L65 53.1M59 59L59 59.1M71 59L71 59.1M65 65L65 65.1M65 59L65 59.1"
				className="s-line-plaster"
				strokeWidth="4"
			/>
		</g>
	</Sticker>
);

const MUG =
	"M18 38L86 38L82 88Q81 96 73 96L31 96Q23 96 22 88ZM85 48C104 44 108 78 82 80";
const STEAM =
	"M38 28C32 21 44 17 38 8M53 28C47 20 59 16 53 5M68 28C62 21 74 17 68 8";

const Coffee = (props: StickerProps) => (
	<Sticker
		viewBox="4 -4 108 108"
		cut={
			<>
				<path d={MUG} />
				<path d={STEAM} fill="none" />
			</>
		}
		{...props}
	>
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={STEAM} className="s-line-steel" strokeWidth="4" />
			<path
				d="M84 52C99 48 101 73 82 75"
				className="s-line-ink"
				strokeWidth="9"
			/>
			<path
				d="M84 52C99 48 101 73 82 75"
				className="s-line-pop"
				strokeWidth="4"
			/>
			<path
				d="M18 38L86 38L82 88Q81 96 73 96L31 96Q23 96 22 88Z"
				className="s-purple"
			/>
			<ellipse cx="52" cy="38" rx="34" ry="7" className="s-coffee" />
			<image href="/icon.png" x="34" y="51" width="36" height="36" />
		</g>
	</Sticker>
);

const STONE = "M18 92L18 46C18 20 34 8 54 8C74 8 90 20 90 46L90 92Z";
const GRASS =
	"M4 98C6 88 12 88 16 92C18 82 26 82 28 91C34 84 40 86 42 92C48 85 56 85 60 92C64 84 72 84 76 91C80 82 88 82 92 92C96 87 102 89 104 98Z";

/** Here lies middleware.ts. */
export const Tombstone = (props: StickerProps) => (
	<Sticker
		viewBox="-4 0 116 106"
		cut={
			<>
				<path d={STONE} />
				<path d={GRASS} />
			</>
		}
		{...props}
	>
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={STONE} className="s-stone" />
			<path
				d="M28 46C28 28 38 18 52 17"
				className="s-line-white"
				strokeWidth="4"
			/>
			<path d="M85 28L78 34L82 41" className="s-line-stone" />
			<g className="s-epitaph">
				<text x="54" y="38" fontSize="15" fontWeight="700">
					RIP
				</text>
				<text x="54" y="54" fontSize="9" fontWeight="600">
					middleware.ts
				</text>
				<text x="54" y="68" fontSize="9">
					2022 - 2025
				</text>
			</g>
			<path d={GRASS} className="s-leaf" />
			<g className="s-paper" strokeWidth="2">
				<circle cx="24" cy="84" r="4" />
				<circle cx="82" cy="85" r="4" />
			</g>
		</g>
	</Sticker>
);

/** From the first commit of the morning, in minutes. */
const MORNING = [
	{ at: 0, time: "06:18", what: "The security fix" },
	{ at: 102, time: "08:00", what: "Better Auth and Tailwind 4" },
	{ at: 123, time: "08:21", what: "Next.js 16" },
	{ at: 133, time: "08:31", what: "All the other packages" },
	{ at: 209, time: "09:47", what: "This post" },
];

/** The commits of 4 December, with the gaps between them to scale. */
export const Morning = () => (
	<Figure caption="4 December 2025, Indian time. The gaps are to scale.">
		<div className="morning">
			<span aria-hidden="true" />
			<ol>
				{MORNING.map(({ at, time, what }) => (
					<li key={time} style={{ "--at": at / 209 } as CSSProperties}>
						<time>{time}</time> {what}
					</li>
				))}
			</ol>
			<Coffee width={92} tilt={7} className="morning-coffee" />
		</div>
	</Figure>
);

/** What opening a link took before and after proxy.ts. */
export const Detour = () => (
	<Figure caption="The gap on the right is a request that Teensy no longer makes.">
		<div className="flows">
			<Flow
				title="Version 6"
				steps={[
					{ text: "Someone opens a link" },
					{ text: "middleware.ts" },
					{ text: "Teensy’s own /api/url", kind: "extra" },
					{ text: "The database" },
					{ text: "The page opens", kind: "out" },
				]}
			/>
			<Flow
				title="Version 7"
				steps={[
					{ text: "Someone opens a link" },
					{ text: "proxy.ts" },
					{ text: "", kind: "none" },
					{ text: "The database" },
					{ text: "The page opens", kind: "out" },
				]}
			/>
		</div>
	</Figure>
);

const BUILDS = [
	{ name: "Before", time: "3 min", seconds: 180 },
	{ name: "Turbopack", time: "50 s", seconds: 50 },
];
const SPEED = 50;

/** Two builds side by side, 50 times as fast as they were. */
export function BuildRace() {
	const box = useRef<HTMLDivElement>(null);
	const seen = useSeen(box);
	const [round, setRound] = useState(0);
	return (
		<Figure caption="One production build, played 50 times faster than it was.">
			<div ref={box} data-seen={seen} className="race">
				{BUILDS.map(({ name, time, seconds }) => (
					<p
						key={`${name}${round}`}
						style={
							{
								"--share": seconds / 180,
								"--takes": `${seconds / SPEED}s`,
							} as CSSProperties
						}
					>
						{name}
						<span aria-hidden="true" />
						<strong>{time}</strong>
					</p>
				))}
				<Button look="quiet" onClick={() => setRound(round + 1)}>
					Race again
				</Button>
			</div>
		</Figure>
	);
}
