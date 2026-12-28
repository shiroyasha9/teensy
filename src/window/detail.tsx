import {
	dateText,
	expiryText,
	lastOpened,
	pathOf,
	plural,
	pretty,
} from "@/links/format";
import { safeDestination } from "@/links/rules";
import type { Link, Links } from "@/links/use-links";
import { Bars } from "@/ui/bars";
import { Favicon } from "@/ui/favicon";
import { Qr } from "@/ui/qr";
import { Fact, Title } from "./title";

export function Detail({ link, links }: { link: Link; links: Links }) {
	return (
		<>
			<header>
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
			</header>
			<Bars days={link.days} timeZone={links.timeZone} />
			<div className="flex items-start gap-7">
				<dl className="flex-1">
					<Fact name="Opened">{plural(link.total, "time")}</Fact>
					<Fact name="Last opened">{lastOpened(link)}</Fact>
					<Fact name="Created">{dateText(link.createdAt, links.timeZone)}</Fact>
					<Fact name="Password">{link.locked ? "On" : "Off"}</Fact>
					<Fact name="Expires">{expiryText(link)}</Fact>
				</dl>
				<Qr
					address={`https://${links.host}${pathOf(link.alias)}`}
					className="w-[116px] flex-none rounded-xl max-narrow:hidden max-phone:block"
				/>
			</div>
			{!links.user && (
				<p className="text-dim">
					This link was made without an account, so it can’t be changed later.
				</p>
			)}
		</>
	);
}
