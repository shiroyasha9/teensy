import { ArrowUpRight, Check, Copy, Lock, type LucideIcon } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { expiryText, pretty } from "@/links/format";
import type { Link, Links } from "@/links/use-links";
import { GlassTiles } from "@/look/glass";
import { IconButton } from "@/ui/button";
import { brandOf, Favicon } from "@/ui/favicon";
import { Keys } from "@/ui/keys";

export type LinkItem = { key: string; kind: "link"; link: Link };
/** What an action can do to the right side of the window. */
export type Pane = {
	enter: () => void;
	focus: (field: "alias" | "password") => void;
	save: (more?: { expiresInDays: number }) => void;
};
export type ActionItem = {
	key: string;
	kind: "command" | "way";
	icon: LucideIcon;
	name: string;
	detail: string;
	/** Extra words that find it in the search. */
	find?: string;
	/** What Enter does, in one word. Without it there is nothing to run. */
	verb?: string;
	run: (pane: Pane) => void;
};
export type Item = LinkItem | ActionItem;

const HEAD = "px-3 pt-3 pb-2 font-medium text-[13px] text-dim leading-[1.4]";

type Actions = {
	links: Links;
	onPick: (item: Item) => void;
	onRun: (item: Item) => void;
};

function CopyIcon({ link, links }: { link: Link; links: Links }) {
	const [copied, setCopied] = useState(false);
	return (
		<IconButton
			tabIndex={-1}
			aria-label={`Copy ${links.short(link.alias)}`}
			title="Copy"
			onClick={async () => {
				if (await links.copy(link.alias, true)) {
					setCopied(true);
					setTimeout(() => setCopied(false), 1400);
				}
			}}
		>
			{copied ? <Check size={16} /> : <Copy size={16} strokeWidth={1.8} />}
		</IconButton>
	);
}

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

function Row({ item, on, ...act }: { item: Item; on: boolean } & Actions) {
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
				onDoubleClick={() => item.kind !== "way" && act.onRun(item)}
				className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl pr-2 pl-3 text-left max-phone:h-[52px]"
			>
				{isLink ? (
					<Favicon url={item.link.url} />
				) : (
					<item.icon size={18} strokeWidth={1.8} className="w-5 flex-none" />
				)}
				<strong className="max-w-[62%] flex-none truncate text-[15px] font-medium tracking-[-0.005em] max-phone:max-w-none max-phone:flex-1">
					{isLink ? item.link.alias : item.name}
				</strong>
				<span className="flex-1 truncate text-dim max-phone:hidden">
					{isLink ? pretty(item.link.url) : item.detail}
				</span>
				{isLink && item.link.locked && (
					<Lock size={13} strokeWidth={1.8} className="flex-none text-dim" />
				)}
				{isLink && item.link.expiresAt && (
					<span className="flex-none text-[13px] text-dim">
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
}: { title: string; items: Item[]; selected?: Item } & Actions) => (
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
							<strong className="w-full truncate text-[14.5px] font-semibold tracking-[-0.01em] text-shadow-[0_1px_2px_#0005] max-phone:text-[13px]">
								{link.alias}
							</strong>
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
