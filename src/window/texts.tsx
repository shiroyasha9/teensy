import type { ReactNode } from "react";
import { siGoogle } from "simple-icons";
import { Button } from "@/ui/button";
import { Hand } from "@/ui/hand";
import { Keys } from "@/ui/keys";
import { Mark } from "@/ui/mark";
import { Wordmark } from "@/ui/wordmark";
import { Title } from "./title";

export const GoogleMark = () => (
	<Mark path={siGoogle.path} className="size-4" />
);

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

export const SignedOut = ({
	busy,
	onSignIn,
}: {
	busy: boolean;
	onSignIn: () => void;
}) => (
	<div className="grid h-full content-center justify-items-start gap-4 px-2.5">
		<Hand pinch={busy} className="-ml-2 size-[104px]" />
		<Wordmark className="h-7" />
		<h2 className="text-[34px] leading-[1.15] font-semibold tracking-[-0.035em]">
			Long links, pinched short.
		</h2>
		<p className="max-w-[424px] text-base leading-normal text-dim">
			Paste one above and it’s ready to share, no account needed. Sign in first
			to keep your links, see how often they are opened, and change them later.
		</p>
		<Button onClick={onSignIn} className="mt-1.5">
			<GoogleMark />
			{busy ? "Waiting for Google…" : "Continue with Google"}
		</Button>
	</div>
);

const SHORTCUTS = [
	["Move", "↑ ↓"],
	["Open the selected link", "↵"],
	["Open a tile", "⌥ 1–8"],
	["All actions", "⌘ K"],
	["Copy short link", "⌘ C"],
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
