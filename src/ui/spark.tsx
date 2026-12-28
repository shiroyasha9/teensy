import { cn } from "./cn";

const HEIGHT = 20;

/** The opens of the last two weeks as a small line without numbers. Nothing when there were none. */
export function Spark({
	days,
	className,
}: {
	days: number[];
	className?: string;
}) {
	const recent = days.slice(-14);
	const top = Math.max(...recent);
	if (top === 0) {
		return null;
	}
	const points = recent.map((n, x) => `${x},${HEIGHT * (1 - n / top)}`);
	return (
		<svg
			viewBox={`0 0 ${recent.length - 1} ${HEIGHT}`}
			preserveAspectRatio="none"
			aria-hidden="true"
			className={cn("overflow-visible", className)}
		>
			<polyline
				points={points.join(" ")}
				fill="none"
				stroke="currentColor"
				strokeWidth={2}
				strokeLinecap="round"
				strokeLinejoin="round"
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	);
}
