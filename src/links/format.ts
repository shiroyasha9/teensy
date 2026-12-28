import type { Link } from "./functions";
import { DAY, HOUR, parseUrl } from "./rules";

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

export const chatName = (number: string) => `WhatsApp chat with ${number}`;

export const count = (n: number) => n.toLocaleString("en");
export const plural = (n: number, one: string, many = `${one}s`) =>
	`${count(n)} ${n === 1 ? one : many}`;

export const sum = (days: number[]) => days.reduce((a, b) => a + b, 0);

export const byUse = (links: Link[]) =>
	links.toSorted((a, b) => sum(b.days) - sum(a.days) || b.id - a.id);

export function expiryText({ expiresAt }: Link) {
	if (expiresAt === null) {
		return "Never";
	}
	const left = expiresAt - Date.now();
	if (left <= 0) {
		return "Expired";
	}
	return left < DAY
		? `In ${plural(Math.ceil(left / HOUR), "hour")}`
		: `In ${plural(Math.ceil(left / DAY), "day")}`;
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

export function lastOpened({ days, total }: Link) {
	const ago = days.length - 1 - days.findLastIndex((n) => n > 0);
	if (ago === days.length) {
		return total ? "Over a month ago" : "Not yet";
	}
	return ["Today", "Yesterday"][ago] ?? `${ago} days ago`;
}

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
