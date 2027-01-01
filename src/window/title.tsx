import type { ReactNode } from "react";
import { cn } from "@/ui/cn";

/** The name of a link. It goes to the next line as a whole, and breaks only when it is longer than a line. */
export const Name = ({ children }: { children: ReactNode }) => (
	<span className="inline-block max-w-full">{children}</span>
);

/** The big heading of the right pane. With a `host` it shows a short link. */
export const Title = ({
	host,
	className,
	children,
}: {
	host?: string;
	className?: string;
	children: ReactNode;
}) => (
	<h2
		className={cn(
			"text-[27px] leading-[1.15] font-semibold tracking-[-0.035em] wrap-break-word",
			className,
		)}
	>
		{host && <span className="font-normal text-dim">{host}/</span>}
		{host && <wbr />}
		{host ? <Name>{children}</Name> : children}
	</h2>
);

/** A label and a value on one line, with a hairline under it. */
export const Fact = ({
	name,
	children,
}: {
	name: string;
	children: ReactNode;
}) => (
	<div className="flex min-h-[35px] items-center justify-between gap-4 border-b border-line py-1.5 last:border-0">
		<dt className="text-dim">{name}</dt>
		<dd className="min-w-0 font-medium tabular-nums">{children}</dd>
	</div>
);
