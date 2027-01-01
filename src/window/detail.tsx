import { Download, Pencil, Share } from "lucide-react";
import { type CSSProperties, useState } from "react";
import {
	createdText,
	expiredAgo,
	expiryColor,
	expiryDay,
	guestEnd,
	lastOpened,
	plural,
	pretty,
} from "@/links/format";
import { safeDestination } from "@/links/rules";
import type { Link, Links } from "@/links/use-links";
import { Bars } from "@/ui/bars";
import { Button } from "@/ui/button";
import { cn } from "@/ui/cn";
import { brandOf, Favicon } from "@/ui/favicon";
import { Hand } from "@/ui/hand";
import { Qr } from "@/ui/qr";
import { toast } from "@/ui/toast";
import { usePhone } from "@/ui/use-phone";
import { CopyButton } from "./copy";
import { Fact, Title } from "./title";

type Props = { link: Link; links: Links; onEdit: () => void };

/** Says that nobody gets through this link, and how to change that. */
function Stopped({ link, links, onEdit }: Props) {
	const [busy, setBusy] = useState(false);
	const expired = expiredAgo(link);
	if (!expired && safeDestination(link.url)) {
		return null;
	}
	const revive = async () => {
		setBusy(true);
		const { alias, url } = link;
		const result = await links.update(link, {
			alias,
			url,
			expiresInHours: null,
		});
		setBusy(false);
		if (!result.ok) {
			toast(result.message);
		}
	};
	return (
		<div className="flex items-center justify-between gap-4 rounded-2xl bg-on py-3 pr-3 pl-4 max-phone:flex-col max-phone:items-start">
			<p>
				{expired
					? `This link expired ${expired}. People who open it ${link.fallback ? `go to ${pretty(link.fallback)}` : "see a page that says so"}.`
					: "Teensy doesn’t open this link, because it is not a web, email or phone link."}
			</p>
			<Button
				className="h-9 px-3.5"
				disabled={busy}
				onClick={expired ? revive : onEdit}
			>
				{expired ? "Make it work again" : "Change where it goes"}
			</Button>
		</div>
	);
}

/** The address someone pasted, squeezed into the short one by the hand. */
const Squeeze = ({ url }: { url: string }) => (
	<div aria-hidden="true" className="pointer-events-none absolute top-0 left-0">
		<Title className="origin-[60px_50%] animate-squeeze font-normal whitespace-nowrap text-dim">
			{pretty(url)}
		</Title>
		<Hand className="absolute -top-3 left-[268px] size-14 max-w-none animate-squeezer" />
	</div>
);

export function Detail({
	link,
	links,
	fresh,
	onEdit,
}: Props & {
	/** It was made a moment ago. */
	fresh: boolean;
}) {
	const phone = usePhone();
	return (
		<div
			style={{ "--brand": brandOf(link.url)?.color } as CSSProperties}
			className="contents"
		>
			<div aria-hidden="true" className="tint-glow" />
			<header className="relative flex flex-wrap items-start justify-between gap-4 max-phone:flex-col">
				{/* As wide as the longest word of the name, so the buttons go under it before it breaks. */}
				<div className="min-w-0 flex-[1_1_min-content] max-phone:w-full max-phone:flex-none">
					{fresh && <Squeeze url={link.url} />}
					<Title
						host={link.domain ?? links.host}
						className={cn(fresh && "origin-left animate-squeezed")}
					>
						{link.alias}
					</Title>
					<p className="mt-2 flex w-0 min-w-full items-center gap-2 text-dim">
						<Favicon url={link.url} className="size-4" />
						<a
							href={safeDestination(link.url) ?? undefined}
							target="_blank"
							rel="noopener noreferrer"
							className="truncate underline decoration-line underline-offset-3"
						>
							{pretty(link.url)}
						</a>
					</p>
				</div>
				<div
					className={cn("flex flex-none gap-2.5", fresh && "animate-arrive")}
				>
					<Button look="quiet" className="h-9 gap-2 px-3.5" onClick={onEdit}>
						<Pencil size={14} strokeWidth={2.2} />
						Edit
					</Button>
					<CopyButton link={link} links={links} />
					{phone && (
						<Button
							look="quiet"
							className="h-9 gap-2 px-3.5"
							onClick={() => links.share(link)}
						>
							<Share size={15} strokeWidth={2.2} />
							Share
						</Button>
					)}
				</div>
			</header>
			{links.user && <Stopped link={link} links={links} onEdit={onEdit} />}
			{links.user && link.total > 0 && (
				<Bars days={link.days} timeZone={links.timeZone} />
			)}
			<div className="flex items-start gap-7">
				<dl className="flex-1">
					{links.user && (
						<Fact name="Opened in total">
							{link.total ? plural(link.total, "time") : "Not yet"}
						</Fact>
					)}
					{links.user && link.total > 0 && (
						<Fact name="Last opened">{lastOpened(link)}</Fact>
					)}
					<Fact name="Created">{createdText(link, links.timeZone)}</Fact>
					<Fact name="Password">{link.locked ? "On" : "Off"}</Fact>
					<Fact name="Expires">
						<span className={expiryColor(link)}>
							{expiryDay(link, links.timeZone)}
						</span>
					</Fact>
					{link.fallback && (
						<Fact name={"Then\u00a0goes\u00a0to"}>
							<span title={link.fallback} className="block truncate">
								{pretty(link.fallback)}
							</span>
						</Fact>
					)}
					{link.card && <Fact name="Preview in chats">Your own</Fact>}
				</dl>
				<button
					type="button"
					onClick={() => links.saveQr(link)}
					className="group w-[116px] flex-none max-narrow:hidden max-phone:block"
				>
					<span className="relative block overflow-hidden rounded-xl">
						<Qr address={links.web(link)} />
						<span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
							<Download size={26} />
						</span>
					</span>
					<span className="block pt-1.5 text-[13px] text-dim group-hover:text-ink">
						Save QR code
					</span>
				</button>
			</div>
			{!links.user && (
				<p className="text-dim">
					{!link.expiresAt && "This link keeps working. "}To change it or see
					how often it is opened, sign in or make a free account in this browser
					before {guestEnd(links.links, links.timeZone)}.
				</p>
			)}
		</div>
	);
}
