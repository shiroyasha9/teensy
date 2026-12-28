import { useState } from "react";
import { count, dayText, plural, sum } from "@/links/format";

export function Bars({ days, timeZone }: { days: number[]; timeZone: string }) {
	const [at, setAt] = useState<number | null>(null);
	const top = Math.max(1, ...days);
	const last = days.length - 1;
	return (
		<figure className="tinted" onPointerLeave={() => setAt(null)}>
			<figcaption className="mb-3 text-dim tabular-nums">
				<b className="text-xl font-semibold tracking-[-0.02em] text-ink">
					{count(at === null ? sum(days) : (days[at] ?? 0))}
				</b>{" "}
				{at === null
					? `${sum(days) === 1 ? "open" : "opens"} in ${days.length} days`
					: `on ${dayText(last - at, timeZone)}`}
			</figcaption>
			<div
				role="img"
				aria-label={`${plural(sum(days), "open")} in the last ${days.length} days`}
				data-none={sum(days) === 0}
				className="grid h-28 grid-cols-[repeat(30,1fr)] data-[none=true]:h-4"
			>
				{days.map((opens, i) => (
					<div
						// oxlint-disable-next-line react/no-array-index-key -- a bar is its day
						key={i}
						data-at={i === at}
						data-today={i === last && opens > 0}
						data-empty={opens === 0}
						onPointerEnter={() => setAt(i)}
						className="group flex items-end px-[1.5px]"
					>
						<div
							style={{ height: `${(opens / top) * 100}%` }}
							className="min-h-[3px] w-full rounded-[3px] bg-tint group-data-[at=true]:bg-ink group-data-[empty=true]:bg-bar-empty group-data-[today=true]:bg-sun"
						/>
					</div>
				))}
			</div>
			<div className="mt-1.5 flex justify-between text-[13px] text-dim">
				<span>{dayText(last, timeZone)}</span>
				<span>Today</span>
			</div>
		</figure>
	);
}
