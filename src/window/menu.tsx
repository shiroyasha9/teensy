import type { LucideIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Keys } from "@/ui/keys";
import { usePhone } from "@/ui/use-phone";

export type MenuAction = {
	icon: LucideIcon;
	name: string;
	keys?: string;
	/** The key that runs it together with ⌘ or Ctrl. */
	key?: string;
	bad?: boolean;
	/** The details have a button for it, so the menu of a phone leaves it out. */
	inDetails?: boolean;
	run: () => void;
};

/** A short list of actions with its own search, driven by the same keys as the window. */
export function Menu({
	side,
	title,
	detail,
	actions,
	onClose,
}: {
	side: "account" | "actions";
	title?: string;
	detail?: string;
	actions: MenuAction[];
	onClose: () => void;
}) {
	const [text, setText] = useState("");
	const [at, setAt] = useState(0);
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => input.current?.focus(), []);

	const phone = usePhone();
	const found = actions.filter(
		(a) =>
			!(phone && a.inDetails) &&
			a.name.toLowerCase().includes(text.trim().toLowerCase()),
	);
	const row = Math.min(at, found.length - 1);
	const run = (action: MenuAction) => {
		onClose();
		action.run();
	};
	const onKeyDown = (e: KeyboardEvent) => {
		const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
		const action = found[row];
		if (step && found.length) {
			e.preventDefault();
			setAt((row + step + found.length) % found.length);
		}
		if (e.key === "Tab") {
			e.preventDefault();
		}
		if (e.key === "Enter" && action) {
			e.preventDefault();
			e.stopPropagation();
			run(action);
		}
	};
	return (
		// oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys work in its search field
		<div
			role="dialog"
			aria-label={side === "account" ? "Account" : "Actions"}
			data-menu
			data-side={side}
			onKeyDown={onKeyDown}
			onMouseDown={(e) => e.target === input.current || e.preventDefault()}
			className="glass-edge glass-menu absolute bottom-[74px] z-20 w-[290px] rounded-[20px] p-1.5 data-[side=account]:left-[18px] data-[side=actions]:right-[18px] max-phone:z-40 max-phone:rounded-[26px] max-phone:data-[side=account]:top-[calc(64px+env(safe-area-inset-top))] max-phone:data-[side=account]:right-4 max-phone:data-[side=account]:bottom-auto max-phone:data-[side=account]:left-auto max-phone:data-[side=actions]:right-5 max-phone:data-[side=actions]:bottom-[calc(76px+env(safe-area-inset-bottom))]"
		>
			<p className="sr-only" aria-live="polite">
				{found[row]?.name}
			</p>
			{title && (
				<p className="grid px-[11px] pt-[9px] pb-2 text-dim">
					<b className="truncate font-semibold text-ink">{title}</b>
					{detail && <span className="truncate">{detail}</span>}
				</p>
			)}
			<ul>
				{found.map((action, i) => (
					<li key={action.name}>
						<button
							type="button"
							tabIndex={-1}
							data-on={i === row}
							data-bad={action.bad}
							onPointerMove={() => setAt(i)}
							onClick={() => run(action)}
							className="flex h-10 w-full items-center gap-[11px] rounded-xl pr-[9px] pl-[11px] text-left data-[bad=true]:text-bad data-[on=true]:bg-on max-phone:h-12 max-phone:rounded-[20px] max-phone:text-base max-phone:active:bg-on max-phone:data-[on=true]:bg-transparent"
						>
							<action.icon size={16} strokeWidth={1.8} />
							<span className="flex-1">{action.name}</span>
							{action.keys && (
								<span className="max-phone:hidden">
									<Keys keys={action.keys} />
								</span>
							)}
						</button>
					</li>
				))}
			</ul>
			{found.length === 0 && (
				<p className="px-[11px] py-2.5 text-dim">No action called {text}</p>
			)}
			<input
				ref={input}
				value={text}
				onChange={(e) => {
					setText(e.target.value);
					setAt(0);
				}}
				placeholder="Search actions"
				aria-label="Search actions"
				autoComplete="off"
				spellCheck={false}
				className="mt-1.5 h-10 w-full border-t border-line px-[11px] pt-1 outline-0 max-phone:hidden"
			/>
		</div>
	);
}
