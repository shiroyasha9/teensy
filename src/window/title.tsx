import type { ReactNode } from "react";

/** The big heading of the right pane. With a `host` it shows a short link. */
export const Title = ({
	host,
	children,
}: {
	host?: string;
	children: ReactNode;
}) => (
	<h2 className="text-[27px] leading-[1.15] font-semibold tracking-[-0.035em] wrap-anywhere">
		{host && <span className="font-normal text-dim">{host}/</span>}
		{children}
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
	<div className="flex min-h-[35px] items-center justify-between gap-4 border-b border-line last:border-0">
		<dt className="text-dim">{name}</dt>
		<dd className="font-medium tabular-nums">{children}</dd>
	</div>
);
