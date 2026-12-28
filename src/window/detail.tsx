import { Download, Pencil, Share } from "lucide-react";
import type { CSSProperties } from "react";
import {
	dateText,
	expiryColor,
	expiryText,
	lastOpened,
	plural,
	pretty,
} from "@/links/format";
import { safeDestination } from "@/links/rules";
import type { Link, Links } from "@/links/use-links";
import { Bars } from "@/ui/bars";
import { Button } from "@/ui/button";
import { brandOf, Favicon } from "@/ui/favicon";
import { Qr } from "@/ui/qr";
import { usePhone } from "@/ui/use-phone";
import { CopyButton } from "./copy";
import { Fact, Title } from "./title";

export function Detail({
	link,
	links,
	onEdit,
}: {
	link: Link;
	links: Links;
	onEdit: () => void;
}) {
	const phone = usePhone();
	return (
		<div
			style={{ "--brand": brandOf(link.url)?.color } as CSSProperties}
			className="contents"
		>
			<div aria-hidden="true" className="tint-glow" />
			<header className="flex items-start justify-between gap-4 max-phone:flex-col">
				<div className="min-w-0 max-phone:w-full">
					<Title host={links.host}>{link.alias}</Title>
					<p className="mt-2 flex items-center gap-2 text-dim">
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
				<div className="flex flex-none gap-2.5">
					{links.user && (
						<Button look="quiet" className="h-9 gap-2 px-3.5" onClick={onEdit}>
							<Pencil size={14} strokeWidth={2.2} />
							Edit
						</Button>
					)}
					<CopyButton link={link} links={links} />
					{phone && (
						<Button
							look="quiet"
							className="h-9 gap-2 px-3.5"
							onClick={() => links.share(link.alias)}
						>
							<Share size={15} strokeWidth={2.2} />
							Share
						</Button>
					)}
				</div>
			</header>
			<Bars days={link.days} timeZone={links.timeZone} />
			<div className="flex items-start gap-7">
				<dl className="flex-1">
					<Fact name="Opened">{plural(link.total, "time")}</Fact>
					<Fact name="Last opened">{lastOpened(link)}</Fact>
					<Fact name="Created">{dateText(link.createdAt, links.timeZone)}</Fact>
					<Fact name="Password">{link.locked ? "On" : "Off"}</Fact>
					<Fact name="Expires">
						<span className={expiryColor(link)}>{expiryText(link)}</span>
					</Fact>
				</dl>
				<button
					type="button"
					aria-label="Download the QR code"
					title="Download the QR code"
					onClick={() => links.saveQr(link.alias)}
					className="group relative w-[116px] flex-none overflow-hidden rounded-xl max-narrow:hidden max-phone:block"
				>
					<Qr address={links.web(link.alias)} />
					<span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
						<Download size={26} />
					</span>
				</button>
			</div>
			{!links.user && (
				<p className="text-dim">
					This link was made without an account, so it can’t be changed later.
				</p>
			)}
		</div>
	);
}
