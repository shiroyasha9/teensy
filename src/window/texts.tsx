import type { ReactNode } from "react";
import { Keys } from "@/ui/keys";
import { Title } from "./title";

export const Text = ({
	title,
	text,
	children,
}: {
	title: string;
	text?: string;
	children?: ReactNode;
}) => (
	<div className="grid grid-cols-1 justify-items-start gap-3.5">
		<Title>{title}</Title>
		{text && <p className="max-w-[44ch] text-[15px] text-dim">{text}</p>}
		{children}
	</div>
);

const SHORTCUTS = [
	["Move", "↑ ↓"],
	["Open the selected link", "↵"],
	["Open one of the top eight links", "⌥ 1–8"],
	["All actions", "⌘ K"],
	["Copy link", "⌘ C"],
	["Edit", "⌘ E"],
	["Delete", "⌘ ⌫"],
	["Undo", "⌘ Z"],
	["Show commands only", "/"],
	["This list", "?"],
	["Back", "esc"],
] as const;

export const Shortcuts = () => (
	<div className="grid gap-3.5">
		<Title>Keyboard shortcuts</Title>
		<dl>
			{SHORTCUTS.map(([name, keys]) => (
				<div
					key={name}
					className="flex min-h-[38px] items-center justify-between gap-4 border-b border-line last:border-0"
				>
					<dt>{name}</dt>
					<dd>
						<Keys keys={keys} />
					</dd>
				</div>
			))}
		</dl>
	</div>
);
