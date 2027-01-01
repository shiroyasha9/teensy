import { ArrowUpRight, Clock, Lock, type LucideIcon } from "lucide-react";
import { type CSSProperties, useState } from "react";
import type { Release } from "@/blog/releases";
import {
	expiryColor,
	expiryText,
	leftText,
	plural,
	pretty,
	sum,
} from "@/links/format";
import type { Link, Links } from "@/links/use-links";
import { GlassTiles } from "@/look/glass";
import { IconButton } from "@/ui/button";
import { cn } from "@/ui/cn";
import { brandOf, Favicon } from "@/ui/favicon";
import { Keys } from "@/ui/keys";
import { Spark } from "@/ui/spark";
import { CopyIcon } from "./copy";
import type { CreateHandle } from "./link-form";

type Hue = "violet" | "pink" | "blue" | "teal" | "amber" | "slate";
export type LinkItem = { key: string; kind: "link"; link: Link };
/** What an action can do to the right side of the window. */
export type Pane = CreateHandle & {
	enter: () => void;
	/** Opens the empty form, with this name in it. */
	start: (alias: string) => void;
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
	/** What the button under the details says. Without it they have no button, or their own. */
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

/** The small coloured square with an icon that marks a command. */
export const Chip = ({ hue, icon: Icon }: Pick<ActionItem, "hue" | "icon">) => (
	<span
		style={{ background: `var(--${hue})` }}
		className="grid size-6 flex-none place-items-center rounded-[7px] text-white inset-shadow-[0_1px_0_#ffffff40]"
	>
		<Icon size={14} strokeWidth={2.2} />
	</span>
);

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
	fresh,
	...act
}: { item: LinkItem | ActionItem; on: boolean; fresh: boolean } & Actions) {
	const isLink = item.kind === "link";
	return (
		<li
			data-on={on}
			data-fresh={fresh}
			className="group flex items-center rounded-xl pr-1.5 hover:bg-hover data-[fresh=true]:animate-drop-in data-[on=true]:bg-on max-phone:data-[on=true]:bg-transparent"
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
					<Chip hue={item.hue} icon={item.icon} />
				)}
				<span className="flex min-w-0 flex-1 items-baseline gap-3 max-phone:grid max-phone:gap-0">
					<strong className="flex max-w-[62%] flex-none text-[15px] font-medium tracking-[-0.005em] max-phone:max-w-none">
						{isLink && item.link.domain && (
							<>
								{/* The first to give way, so the name itself stays readable. */}
								<span className="min-w-0 shrink-[99] truncate font-normal text-dim">
									{item.link.domain}
								</span>
								<span className="font-normal text-dim">/</span>
							</>
						)}
						<span className="min-w-0 truncate">
							{isLink ? item.link.alias : item.name}
						</span>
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
						{leftText(item.link)}
					</span>
				)}
			</button>
			{isLink && act.links.user && item.link.total > 0 && (
				<span className="flex-none pr-2 text-[13px] text-dim tabular-nums group-hover:hidden group-data-[on=true]:hidden max-phone:hidden">
					{plural(item.link.total, "open")}
				</span>
			)}
			{isLink && (
				<span className="hidden flex-none gap-0.5 group-hover:flex group-data-[on=true]:flex max-phone:flex">
					<CopyIcon link={item.link} links={act.links} />
					<OpenIcon link={item.link} onOpen={() => act.onRun(item)} />
				</span>
			)}
		</li>
	);
}

export function Rows({
	title,
	items,
	selected,
	made,
	...act
}: {
	title: string;
	items: (LinkItem | ActionItem)[];
	selected?: Item;
	/** The links that were made a moment ago. They drop in, and what is under them makes room. */
	made: Link[];
} & Actions) {
	const [whole, setWhole] = useState(false);
	// On a phone the commands are under the links, so a long list starts with eight rows there.
	const cut = !whole && items.length > 10;
	const isFresh = (item: Item) =>
		item.kind === "link" && made.some((l) => l.id === item.link.id);
	return (
		<section
			style={{ "--fresh": made.length } as CSSProperties}
			data-fresh={items.some(isFresh)}
			className="phone-glass [--room:calc(var(--fresh)*44px)] max-phone:mt-3 max-phone:rounded-[28px] max-phone:p-1.5 max-phone:[--room:calc(var(--fresh)*56px)] [[data-fresh=true]~&]:animate-make-room"
		>
			<h2 className={HEAD}>{title}</h2>
			<ul
				className={cn(
					// Only the rows someone can see: there may be hundreds.
					"[&>[data-fresh=true]~[data-fresh=false]:nth-child(-n+24)]:animate-make-room",
					cut && "max-phone:[&>:nth-child(n+9)]:hidden",
				)}
			>
				{items.map((item) => (
					<Row
						key={item.key}
						item={item}
						on={item === selected}
						fresh={isFresh(item)}
						{...act}
					/>
				))}
			</ul>
			{cut && (
				<button
					type="button"
					onClick={() => setWhole(true)}
					className="hidden h-12 w-full rounded-[22px] font-semibold text-pop-ink active:bg-on max-phone:block"
				>
					Show all {items.length}
				</button>
			)}
		</section>
	);
}

export const Tiles = ({
	items,
	selected,
	onPick,
	onRun,
}: { items: LinkItem[]; selected?: Item } & Omit<Actions, "links">) => (
	<GlassTiles>
		<h2 className={cn(HEAD, "max-phone:sr-only")}>
			{items.some(({ link }) => sum(link.days) > 0)
				? "Most opened in the last 30 days"
				: "Your links"}
		</h2>
		<ul
			data-tiles
			className="grid grid-cols-4 gap-[9px] px-1 pt-0.5 pb-1.5 max-narrow:grid-cols-2 max-phone:grid-cols-4 max-phone:gap-2.5 max-phone:px-0"
		>
			{items.map((item, i) => {
				const { link } = item;
				const color = brandOf(link.url)?.color;
				// On a phone the first ones are large, and the rest are in a row of small ones.
				const large = i < 4;
				return (
					<li
						key={item.key}
						data-on={item === selected}
						data-large={large}
						className="group relative max-phone:data-[large=true]:col-span-2"
					>
						<button
							type="button"
							tabIndex={-1}
							data-tinted={!!color}
							style={{ "--brand": color } as CSSProperties}
							onClick={() => onPick(item)}
							onDoubleClick={() => onRun(item)}
							className="glass-tile glass-edge relative flex h-[84px] w-full flex-col justify-between rounded-[18px] p-[13px] text-left outline-offset-2 outline-(--tile-ring) max-phone:rounded-[22px] max-phone:p-3 max-phone:transition-transform max-phone:duration-150 max-phone:ease-out max-phone:group-data-[large=true]:h-[112px] max-phone:group-data-[large=true]:rounded-[26px] max-phone:group-data-[large=true]:p-4 max-phone:active:scale-[0.97] phone:group-data-[on=true]:outline-2"
						>
							<Favicon
								url={link.url}
								className="size-[22px] text-white! max-phone:group-data-[large=true]:size-[26px]"
							/>
							<strong
								data-clock={!!link.expiresAt}
								className="w-full truncate text-[14.5px] font-semibold tracking-[-0.01em] text-shadow-[0_1px_2px_#0005] data-[clock=true]:pr-5 max-phone:text-[13px] max-phone:group-data-[large=true]:text-[17px]"
							>
								{link.alias}
							</strong>
							{large && (
								<Spark
									days={link.days}
									className="absolute right-4 bottom-[46px] hidden h-[26px] w-[42%] text-white/75 max-phone:block"
								/>
							)}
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
							className="absolute top-[7px] right-[7px] text-white opacity-0 group-hover:opacity-100 hover:bg-white/20 hover:text-white max-phone:top-1 max-phone:right-1 max-phone:rounded-full max-phone:opacity-100 max-phone:group-data-[large=false]:hidden"
						/>
					</li>
				);
			})}
		</ul>
	</GlassTiles>
);
