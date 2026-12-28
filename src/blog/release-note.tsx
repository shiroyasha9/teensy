import type { ReactNode } from "react";
import { Title } from "@/window/title";
import { bodies } from "./bodies";
import "./blog.css";
import { Cover, releaseDate } from "./cover";
import { findRelease } from "./releases";
import { Lemon } from "./v5";
import { SleepyHand } from "./v6";
import { Patched } from "./v7";
import { Drop, Snowflake } from "./v8";

/** What is stuck on the cover of each release. */
const STUCK: Record<string, ReactNode> = {
	v5: <Lemon width={118} tilt={12} />,
	v6: <SleepyHand width={118} tilt={8} />,
	v7: <Patched width={124} tilt={-8} />,
	v8: (
		<>
			<Snowflake width={78} tilt={10} />
			<Drop width={88} tilt={8} />
		</>
	),
};

/** One release in full. Only the routes of the release notes load it, with the texts of all of them. */
export function ReleaseNote({ version }: { version: string }) {
	const release = findRelease(version);
	if (!release) {
		return null;
	}
	const { subtitle, date, changelog, cover } = release;
	return (
		<article className="@container">
			<div className="relative">
				<Cover
					version={version}
					wallpaper={cover}
					className="mb-6 h-[170px] rounded-[16px] text-[80px] max-phone:h-[150px] @2xl:mb-9 @2xl:h-[300px] @2xl:rounded-[20px] @2xl:text-[140px]"
				/>
				<div className="stuck">{STUCK[version]}</div>
			</div>
			<Title className="@2xl:text-[40px]">Teensy {version}</Title>
			<p className="mt-1 text-base @2xl:mt-2 @2xl:text-lg">{subtitle}</p>
			<p className="mt-1.5 flex flex-wrap gap-x-4 text-dim">
				<time dateTime={date}>{releaseDate(date)}</time>
				<a
					href={changelog}
					target="_blank"
					rel="noopener noreferrer"
					className="underline underline-offset-3"
				>
					Changelog on GitHub
				</a>
			</p>
			<div className="post mt-6 @2xl:mt-9 @2xl:text-[17px]/[1.75]">
				{bodies[version]}
			</div>
		</article>
	);
}
