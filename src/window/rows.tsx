import { ArrowUpRight, Clock, Lock, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import type { Release } from "@/blog/releases";
import { expiryColor, expiryText, pretty } from "@/links/format";
import type { Link, Links } from "@/links/use-links";
import { GlassTiles } from "@/look/glass";
import { IconButton } from "@/ui/button";
import { cn } from "@/ui/cn";
import { brandOf, Favicon } from "@/ui/favicon";
import { Keys } from "@/ui/keys";
import { CopyIcon } from "./copy";
import type { CreateHandle } from "./link-form";

type Hue = "violet" | "pink" | "blue" | "teal" | "amber" | "slate";
export type LinkItem = { key: string; kind: "link"; link: Link };
/** What an action can do to the right side of the window. */
export type Pane = CreateHandle & {
	enter: () => void;
};
export type ActionItem = {
	key: string;
	kind: "command" | "way";
	icon: LucideIcon;
	hue: Hue;
	name: string;
	detail: string;
	/** Extra words that find it in the search. */
	find?: string;
	/** What Enter does, in one word. Without it there is nothing to run. */
	verb?: string;
	/** A click runs it at once, because there is nothing to show first. */
	instant?: boolean;
	run: (pane: Pane) => void;
};
type ReleaseItem = {
	key: string;
	kind: "release";
	release: Release;
	verb: string;
};
export type Item = LinkItem | ActionItem | ReleaseItem;

/** What one click already ran, a double click must not run again. */
export const runsOnClick = (item: Item): item is ActionItem =>
	item.kind === "way" || (item.kind === "command" && !!item.instant);

const HEAD = "px-3 pt-3 pb-2 font-medium text-[13px] text-dim leading-[1.4]";

type Actions = {
	links: Links;
	onPick: (item: Item) => void;
	onRun: (item: Item) => void;
};

const OpenIcon = ({
	link,
	onOpen,
	className,
}: {
	link: Link;
	onOpen: () => void;
	className?: string;
}) => (
	<IconButton
		tabIndex={-1}
		aria-label={`Open ${link.alias}`}
		title="Open"
		onClick={onOpen}
		className={className}
	>
		<ArrowUpRight size={16} strokeWidth={1.8} />
	</IconButton>
);

function Row({
	item,
	on,
	...act
}: { item: LinkItem | ActionItem; on: boolean } & Actions) {
	const isLink = item.kind === "link";
	return (
		<li
			data-on={on}
			className="group flex items-center rounded-xl pr-1.5 hover:bg-hover data-[on=true]:bg-on max-phone:data-[on=true]:bg-transparent"
		>
			<button
				type="button"
				tabIndex={-1}
				onClick={() => act.onPick(item)}
				onDoubleClick={() => !runsOnClick(item) && act.onRun(item)}
				className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl pr-2 pl-3 text-left max-phone:h-14"
			>
				{isLink ? (
					<span className="grid w-6 flex-none place-items-center">
						<Favicon url={item.link.url} />
					</span>
				) : (
					<span
						style={{ background: `var(--${item.hue})` }}
						className="grid size-6 flex-none place-items-center rounded-[7px] text-white inset-shadow-[0_1px_0_#ffffff40]"
					>
						<item.icon size={14} strokeWidth={2.2} />
					</span>
				)}
				<span className="flex min-w-0 flex-1 items-baseline gap-3 max-phone:grid max-phone:gap-0">
					<strong className="max-w-[62%] flex-none truncate text-[15px] font-medium tracking-[-0.005em] max-phone:max-w-none">
						{isLink ? item.link.alias : item.name}
					</strong>
					<span className="flex-1 truncate text-dim max-phone:text-[13px] max-phone:leading-tight">
						{isLink ? pretty(item.link.url) : item.detail}
					</span>
				</span>
				{isLink && item.link.locked && (
					<Lock size={13} strokeWidth={1.8} className="flex-none text-dim" />
				)}
				{isLink && item.link.expiresAt && (
					<span
						className={cn(
							"flex-none text-[13px] text-dim",
							expiryColor(item.link),
						)}
					>
						{expiryText(item.link)}
					</span>
				)}
			</button>
			{isLink && (
				<span className="hidden flex-none gap-0.5 group-hover:flex group-data-[on=true]:flex max-phone:flex">
					<CopyIcon link={item.link} links={act.links} />
					<OpenIcon link={item.link} onOpen={() => act.onRun(item)} />
				</span>
			)}
		</li>
	);
}

export const Rows = ({
	title,
	items,
	selected,
	...act
}: {
	title: string;
	items: (LinkItem | ActionItem)[];
	selected?: Item;
} & Actions) => (
	<section>
		<h2 className={HEAD}>{title}</h2>
		<ul>
			{items.map((item) => (
				<Row key={item.key} item={item} on={item === selected} {...act} />
			))}
		</ul>
	</section>
);

export const Tiles = ({
	items,
	selected,
	onPick,
	onRun,
}: { items: LinkItem[]; selected?: Item } & Omit<Actions, "links">) => (
	<GlassTiles>
		<h2 className={HEAD}>Most used</h2>
		<ul
			data-tiles
			className="grid grid-cols-4 gap-[9px] px-1 pt-0.5 pb-1.5 max-narrow:grid-cols-2 max-phone:grid-cols-4 max-phone:gap-2"
		>
			{items.map((item, i) => {
				const { link } = item;
				const color = brandOf(link.url)?.color;
				return (
					<li
						key={item.key}
						data-on={item === selected}
						className="group relative"
					>
						<button
							type="button"
							tabIndex={-1}
							data-tinted={!!color}
							style={{ "--brand": color } as CSSProperties}
							onClick={() => onPick(item)}
							onDoubleClick={() => onRun(item)}
							className="glass-tile glass-edge relative flex h-[84px] w-full flex-col justify-between rounded-[18px] p-[13px] text-left outline-offset-2 outline-(--tile-ring) group-data-[on=true]:outline-2 max-phone:h-20 max-phone:rounded-2xl max-phone:p-[11px]"
						>
							<Favicon url={link.url} className="size-[22px] text-white!" />
							<strong
								data-clock={!!link.expiresAt}
								className="w-full truncate text-[14.5px] font-semibold tracking-[-0.01em] text-shadow-[0_1px_2px_#0005] data-[clock=true]:pr-5 max-phone:text-[13px]"
							>
								{link.alias}
							</strong>
							{link.expiresAt && (
								<Clock
									size={14}
									strokeWidth={2.4}
									aria-label={`Expires: ${expiryText(link)}`}
									className="absolute right-3 bottom-[15px]"
								/>
							)}
						</button>
						<span className="pointer-events-none absolute top-[13px] right-3 text-[12.5px] leading-[18px] font-medium text-white group-hover:opacity-0 max-phone:hidden">
							<Keys keys={`⌥ ${i + 1}`} plain />
						</span>
						<OpenIcon
							link={link}
							onOpen={() => onRun(item)}
							className="absolute top-[7px] right-[7px] text-white opacity-0 group-hover:opacity-100 hover:bg-white/20 hover:text-white max-phone:hidden"
						/>
					</li>
				);
			})}
		</ul>
	</GlassTiles>
);
