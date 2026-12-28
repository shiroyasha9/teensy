import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/ui/button";
import { Figure, Segments, useSeen } from "./figure";
import v5 from "./shots/v5-dark.webp";
import v6 from "./shots/v6-dark.webp";
import { Sticker, type StickerProps } from "./sticker";

/** The outline of the hand in public/icon.png, in a box of 100 by 100. */
const HAND =
	"M49.6 10.3L53.6 10.3L58.5 12.1L84.4 28.1L92.4 37.1L95.5 45.1L96.9 51.8L96.9 64.3L94.6 72.3L90.2 79.9L83.5 86.6L74.6 91.5L66.5 93.3L56.7 93.3L42 88.4L32.6 80.4L27.2 71.4L23.2 67L8.5 60.3L4.9 57.1L4 54.9L5.4 49.1L11.6 45.5L21 46.4L36.2 52.7L41.1 51.3L42.9 49.1L42.4 45.5L33 36.2L17.9 43.3L9.4 43.8L4 39.7L3.1 34.4L6.7 29.5L18.8 23.7L28.1 16.5L31.7 15.2L36.2 15.2L41.1 17.4L44.2 12.9Z";
const CAP =
	"M44 17C52 -3 72 -16 98 -13C112 -11 120 2 119 16L105 14C101 8 96 7 92 9C96 19 97 27 94 36C80 24 62 17 44 17Z";
const BRIM =
	"M41 12C60 10 82 20 97 35C101 39 97 47 91 44C76 32 58 25 42 25C34 24 34 13 41 12Z";

/** The hand before its first visitor of the day. */
export const SleepyHand = (props: StickerProps) => (
	<Sticker
		viewBox="-6 -24 142 128"
		cut={
			<>
				<path d={HAND} />
				<path d={CAP} />
				<path d={BRIM} />
				<circle cx="112" cy="22" r="9" />
			</>
		}
		{...props}
	>
		<image href="/icon.png" width="100" height="100" />
		<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
			<path d={CAP} className="s-purple" />
			<path
				d="M62 8C68 0 76 -5 86 -6M80 14C84 8 90 3 98 2"
				className="s-line-white"
				strokeWidth="5"
			/>
			<path d={BRIM} className="s-paper" />
			<circle cx="112" cy="22" r="9" className="s-paper" />
			<path
				d="M60 66C64 71 71 71 75 66M81 59C84 63 89 63 92 58"
				className="s-line-ink"
			/>
		</g>
	</Sticker>
);

const VERSIONS = { v5: "Version 5", v6: "Version 6" };
const SHOTS = { v5, v6 };
type Version = keyof typeof SHOTS;

/** The same page in two versions, one on top of the other. */
export function SpotTheDifference() {
	const [now, setNow] = useState<Version>("v5");
	const [found, setFound] = useState(false);
	return (
		<Figure
			plain
			caption="Two real screenshots, from versions 5 and 6 running on my own computer."
		>
			<div className="spot">
				{(["v5", "v6"] as const).map((version) => (
					<img
						key={version}
						src={SHOTS[version]}
						alt={`The home page of version ${version.slice(1)}, in dark mode.`}
						width={1440}
						height={894}
						loading="lazy"
						data-on={version === now}
						aria-hidden={version !== now}
					/>
				))}
				<span
					aria-hidden="true"
					data-on={found}
					style={{ backgroundImage: `url(${SHOTS[now]})` }}
				/>
			</div>
			<div className="spot-tools">
				<Segments
					label="Which version to show"
					names={VERSIONS}
					now={now}
					onPick={setNow}
				/>
				<Button look="quiet" onClick={() => setFound(!found)}>
					{found ? "Hide it" : "I give up"}
				</Button>
			</div>
		</Figure>
	);
}

/** What happens when someone opens a link while Teensy sleeps. */
export function WakeUp() {
	const box = useRef<HTMLDivElement>(null);
	const seen = useSeen(box);
	return (
		<Figure caption="I did not time each step, so their widths mean nothing.">
			<div ref={box} data-seen={seen} className="wake">
				<p>Version 5</p>
				<ol>
					<li>Wake up</li>
					<li data-kind="extra">Start Prisma</li>
					<li>Find link</li>
					<li data-kind="out">Go</li>
				</ol>
				<p>Version 6</p>
				<ol>
					<li>Wake up</li>
					<li data-kind="extra" aria-hidden="true">
						Start Prisma
					</li>
					<li>Find link</li>
					<li data-kind="out">Go</li>
				</ol>
			</div>
		</Figure>
	);
}

const Monster = ({
	file,
	cut,
	children,
	tilt,
}: {
	file: string;
	cut: ReactNode;
	children: ReactNode;
	tilt: number;
}) => (
	<li>
		<Sticker viewBox="-6 -6 112 112" width={104} tilt={tilt} cut={cut}>
			<g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
				{children}
			</g>
		</Sticker>
		<code>
			{file.slice(0, 4)}
			<br />
			{file.slice(5)}
		</code>
	</li>
);

const LOG =
	"M20 30Q20 22 28 22L72 22Q80 22 80 30L80 88Q80 94 72 94L28 94Q20 94 20 88Z";
const LOG_ARMS = "M20 50L6 42M80 50L94 58M50 22L50 8";
const PUFF =
	"M50 20C58 12 70 16 72 26C84 24 92 34 87 45C97 52 95 66 84 69C84 82 71 89 61 83C54 93 40 92 36 83C24 87 13 78 17 67C5 61 5 48 15 43C11 31 20 22 31 26C34 16 44 13 50 20Z";
const VULTURE =
	"M24 94C14 70 20 48 38 42C34 22 44 8 58 9C72 10 77 21 75 30L88 38C90 42 86 46 80 43L72 40C84 50 88 72 80 94Z";
const SLIME =
	"M50 12C74 12 84 30 84 52C84 66 92 72 92 82C92 92 82 92 78 86C74 80 70 96 62 94C55 92 56 84 50 84C44 84 44 95 36 94C28 93 28 82 22 86C16 92 6 90 8 81C10 72 16 66 16 52C16 30 26 12 50 12Z";

/** The four database changes so far, under the names that Drizzle picked. */
export const Migrations = () => (
	<Figure caption="Drizzle picked the names. The faces are my fault.">
		<ul className="monsters">
			<Monster
				file="0000_wooden_machine_man"
				tilt={-5}
				cut={
					<>
						<path d={LOG} />
						<path d={LOG_ARMS} />
						<path d="M50 9C54 -1 64 -3 70 2C66 11 58 13 50 9Z" />
					</>
				}
			>
				<path d={LOG_ARMS} className="s-line-wood" strokeWidth="6" />
				<path d={LOG} className="s-wood" />
				<path d="M50 9C54 -1 64 -3 70 2C66 11 58 13 50 9Z" className="s-leaf" />
				<path
					d="M28 30L28 38M72 80L72 87M36 84L36 90M64 28L64 32"
					className="s-line-wood"
				/>
				<rect x="29" y="40" width="17" height="15" rx="3" className="s-paper" />
				<rect x="54" y="40" width="17" height="15" rx="3" className="s-paper" />
				<circle cx="39" cy="48" r="3.5" className="s-dot" />
				<circle cx="61" cy="48" r="3.5" className="s-dot" />
				<path
					d="M33 68L67 68M41 64L41 72M50 64L50 72M59 64L59 72"
					className="s-line-ink"
				/>
			</Monster>
			<Monster file="0001_violet_lilandra" tilt={4} cut={<path d={PUFF} />}>
				<path d={PUFF} className="s-violet" />
				<circle cx="37" cy="49" r="9" className="s-paper" />
				<circle cx="64" cy="49" r="9" className="s-paper" />
				<circle cx="39" cy="50" r="4" className="s-dot" />
				<circle cx="66" cy="50" r="4" className="s-dot" />
				<path
					d="M27 42L22 38M31 38L28 32M72 38L75 32M75 42L80 38"
					className="s-line-ink"
				/>
				<path d="M42 66C46 73 55 73 60 66Z" className="s-red" />
				<path
					d="M24 61L30 61M71 61L77 61"
					className="s-line-pink"
					strokeWidth="5"
				/>
			</Monster>
			<Monster
				file="0002_faithful_vulture"
				tilt={-3}
				cut={
					<>
						<path d={VULTURE} />
						<path d="M34 98L70 98" />
					</>
				}
			>
				<path d={VULTURE} className="s-slate" />
				<path
					d="M41 42C36 24 45 11 58 12C70 13 74 22 72 30C70 38 66 42 62 44Z"
					className="s-pink"
				/>
				<path d="M71 27L88 37C91 42 86 47 80 43L68 39Z" className="s-yellow" />
				<path
					d="M34 44C40 38 44 46 50 41C56 38 60 46 68 42C76 46 72 56 64 54C58 60 52 54 48 57C42 61 38 54 34 54C28 52 28 46 34 44Z"
					className="s-paper"
				/>
				<circle cx="61" cy="24" r="6" className="s-paper" />
				<circle cx="63" cy="25" r="2.5" className="s-dot" />
				<path
					d="M52 82C38 74 42 63 52 69C62 63 66 74 52 82Z"
					className="s-red"
				/>
			</Monster>
			<Monster file="0003_slimy_living_mummy" tilt={6} cut={<path d={SLIME} />}>
				<path d={SLIME} className="s-slime" />
				<path
					d="M25 22L74 17L80 28L19 36ZM17 60L84 52L85 63L15 72Z"
					className="s-paper"
				/>
				<circle cx="48" cy="45" r="10" className="s-paper" />
				<circle cx="50" cy="46" r="4.5" className="s-dot" />
				<path d="M40 78C46 74 54 74 60 77" className="s-line-ink" />
				<path d="M70 38L76 44M76 38L70 44" className="s-line-ink" />
			</Monster>
		</ul>
	</Figure>
);

const COMMITS = Array.from({ length: 38 }, (_, i) => i);

/** One dot for each commit of version 6. The filled ones are from the day it came out. */
export const Commits = () => (
	<Figure caption="One dot is one commit. The purple ones are from today.">
		<div aria-hidden="true" className="commits">
			{COMMITS.map((i) => (
				<span key={i} data-on={i >= 9} />
			))}
		</div>
	</Figure>
);
