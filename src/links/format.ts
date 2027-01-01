import type { Link } from "./functions";
import { DAY, GUEST_DAYS, HOUR, parseUrl, slugOf } from "./rules";

export const pretty = (url: string) =>
	url
		.replace(/^(https?:\/\/)?(www\.)?/, "")
		.replace(/^(mailto|tel):/, "")
		.replace(/\/$/, "");

export const site = (url: string) =>
	parseUrl(url)?.host.replace(/^www\./, "") || pretty(url);

/** The path of a short link. Old names can hold a "?", a "#" or a space. */
export const pathOf = (alias: string) =>
	`/${alias.split("/").map(encodeURIComponent).join("/")}`;

/** Opens the form for a new link with this name. In quotes, or the router reads a name like 1e5 as a number. */
export const claimPath = (alias: string) =>
	`/new?name=${encodeURIComponent(JSON.stringify(alias))}`;

/** What the address of the window and its search call a link. */
export const nameOf = ({ alias, domain }: Pick<Link, "alias" | "domain">) =>
	domain ? `${domain}/${alias}` : alias;

export const chatName = (number: string) => `WhatsApp chat with ${number}`;

export const count = (n: number) => n.toLocaleString("en");
export const plural = (n: number, one: string, many = `${one}s`) =>
	`${count(n)} ${n === 1 ? one : many}`;

export const sum = (days: number[]) => days.reduce((a, b) => a + b, 0);

/** The one of `links` that this address opens. */
export function linkAt(url: string, links: Link[], host: string) {
	const alias = parseUrl(url) && slugOf(url);
	return links.find(
		(l) =>
			l.alias === alias && site(`https://${l.domain ?? host}`) === site(url),
	);
}

export const byUse = (links: Link[]) =>
	links.toSorted((a, b) => sum(b.days) - sum(a.days) || b.id - a.id);

export function expiryText({ expiresAt }: Link) {
	if (expiresAt === null) {
		return "Never";
	}
	const left = expiresAt - Date.now();
	return left <= 0 ? "Expired" : `In ${span(left)}`;
}

/** The same for a row, where nothing says what it is about. */
export function leftText({ expiresAt }: Link) {
	const left = (expiresAt ?? 0) - Date.now();
	return left <= 0 ? "Expired" : `${span(left)} left`;
}

/** The day it ends on, or how long is left when that is less than a day. */
export const expiryDay = (link: Link, timeZone: string) =>
	link.expiresAt && link.expiresAt - Date.now() > DAY
		? dateText(link.expiresAt, timeZone)
		: expiryText(link);

/** "3 days", or "5 hours" when it is less than a day. */
const span = (ms: number) =>
	ms < DAY
		? plural(Math.ceil(ms / HOUR), "hour")
		: plural(Math.ceil(ms / DAY), "day");

export const hasExpired = ({ expiresAt }: Link) =>
	expiresAt !== null && expiresAt <= Date.now();

/** Whether a link still sends people to this address. */
export const leadsTo = (url: string) => (link: Link) =>
	link.url === url && !hasExpired(link);

/** How long ago it stopped working, or "" while it works. */
export function expiredAgo({ expiresAt }: Link) {
	const past = Date.now() - (expiresAt ?? Number.POSITIVE_INFINITY);
	return past >= 0 ? `${span(past)} ago` : "";
}

/** Red when it has stopped working, amber in its last week. */
export function expiryColor({ expiresAt }: Link) {
	const left =
		expiresAt === null ? Number.POSITIVE_INFINITY : expiresAt - Date.now();
	if (left <= 0) {
		return "text-bad";
	}
	return left < 7 * DAY ? "text-warn" : "";
}

export function lastOpened({ days }: Link) {
	const ago = days.length - 1 - days.findLastIndex((n) => n > 0);
	if (ago === days.length) {
		return "Over a month ago";
	}
	return ["Today", "Yesterday"][ago] ?? `${ago} days ago`;
}

/** A new link says "Just now" for its first ten minutes. */
export const createdText = ({ createdAt }: Link, timeZone: string) =>
	Date.now() - createdAt < HOUR / 6
		? "Just now"
		: dateText(createdAt, timeZone);

/** The day a guest loses their links. Each new link keeps all of them for longer. */
export const guestEnd = (links: Link[], timeZone: string) =>
	dateText(
		Math.max(...links.map((l) => l.createdAt)) + GUEST_DAYS * DAY,
		timeZone,
	);

export const dateText = (time: number, timeZone: string) =>
	new Date(time).toLocaleDateString("en-IN", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone,
	});

export const dayText = (daysAgo: number, timeZone: string) =>
	new Date(Date.now() - daysAgo * DAY).toLocaleDateString("en-IN", {
		weekday: "short",
		day: "numeric",
		month: "short",
		timeZone,
	});

/** Best match first: the exact name, then names that start with it, contain it, then the address. */
export function searchLinks(links: Link[], text: string) {
	const exact = text.trim();
	const words = exact.toLowerCase();
	if (!words) {
		return links;
	}
	const rank = ({ alias, url }: Link) => {
		const name = alias.toLowerCase();
		if (alias === exact) {
			return 0;
		}
		if (name.startsWith(words)) {
			return 1;
		}
		if (name.includes(words)) {
			return 2;
		}
		return pretty(url).toLowerCase().includes(words) ? 3 : 9;
	};
	return links
		.map((link) => ({ link, rank: rank(link) }))
		.filter((x) => x.rank < 9)
		.sort((a, b) => a.rank - b.rank)
		.map((x) => x.link);
}
