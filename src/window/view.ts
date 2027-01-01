import { nameOf } from "@/links/format";
import { type PAGES, readInput } from "@/links/rules";
import type { Links } from "@/links/use-links";
import {
	ABOUT,
	ACCOUNT,
	DOMAINS,
	FILTERS,
	type Filter,
	KEYS,
	LOOK,
	NEW,
	PREVIEW,
	SIGN_IN,
	SIGN_UP,
} from "./commands";

/** What the window shows, as far as its address says. */
export type View = {
	/** In the search field. */
	text: string;
	filter: Filter | null;
	/** The selected row, or "" for none. */
	key: string;
	editing: boolean;
	/** The details are in use. On a phone the sheet is up. */
	inPane: boolean;
	/** The name that "New link" starts with. */
	newName?: string;
	/** On the sign-in: what they had pasted comes back afterwards. */
	kept?: boolean;
};

export const REST: View = {
	text: "",
	filter: null,
	key: "",
	editing: false,
	inPane: false,
};

export const isRest = ({ text, filter, key }: View) => !(text || filter || key);

/** Selected when the address leads to something that needs an account. It keeps that address, so signing in shows it. */
export const PRIVATE = "private:sign-in";
export const PRIVATE_SIGN_UP = "private:sign-up";

const SHOWN_AT = {
	"/about": ABOUT,
	"/account": ACCOUNT,
	"/appearance": LOOK,
	"/domains": DOMAINS,
	"/login": SIGN_IN,
	"/new": NEW,
	"/shortcuts": KEYS,
	"/signup": SIGN_UP,
	// A page without its name in the list there would open a short link.
} satisfies Record<`/${Exclude<(typeof PAGES)[number], "blogs">}`, string>;
type Page = keyof typeof SHOWN_AT;

/** The search of "/". */
export type HomeSearch = {
	q?: string;
	/** Which links: the `show` of a filter. */
	show?: string;
	link?: string;
	edit?: true;
};
/** The search of "/new". With `card` the preview in chats is open. */
export type NewSearch = { name?: string; card?: true };
export type Address = {
	to: Page | "/";
	search: HomeSearch & NewSearch;
};

// The router reads ?q=123 and ?q=true as a number and a boolean.
export const asText = (value: unknown) =>
	["string", "number", "boolean"].includes(typeof value) && value !== ""
		? String(value)
		: undefined;

type Raw = Record<string, unknown>;
export const newSearch = (search: Raw): NewSearch => ({
	name: asText(search.name),
	card: search.card === true || undefined,
});
export const homeSearch = (search: Raw): HomeSearch => ({
	q: asText(search.q),
	show: asText(search.show),
	link: asText(search.link),
	edit: search.edit === true || undefined,
});

const pageAt = (pathname: string) => {
	const path = pathname.toLowerCase().replace(/(.)\/$/, "$1");
	return path in SHOWN_AT ? (path as Page) : null;
};

export function readView(
	{ pathname, search }: { pathname: string; search: Raw },
	{ user, links, canAddDomains }: Links,
): View {
	const page = pageAt(pathname);
	const secret: View = { ...REST, key: PRIVATE, inPane: true };
	if (page) {
		const { name: newName, card } = page === "/new" ? newSearch(search) : {};
		const key = card ? PREVIEW : SHOWN_AT[page];
		if (!user && key === ACCOUNT) {
			return secret;
		}
		const isOver =
			(user && (key === SIGN_IN || key === SIGN_UP)) ||
			(key === DOMAINS && !canAddDomains);
		if (isOver) {
			return REST;
		}
		return { ...REST, key, inPane: true, newName };
	}
	const { q = "", show, link: name, edit } = homeSearch(search);
	const filter = FILTERS.find((f) => f.show === show) ?? null;
	if (!user && (filter || name)) {
		return secret;
	}
	const link = name && links.find((l) => nameOf(l) === name);
	if (link) {
		const key = `link:${link.id}`;
		return { text: q, filter, key, editing: !!edit, inPane: true };
	}
	// Deleted or renamed since. The search says so, and offers the name. With a domain in front it would read as an address.
	return { ...REST, text: name?.replace(/^[^/]*\.[^/]*\//, "") ?? q, filter };
}

/** Not a pasted address, also not one inside a text: that can be secret, and is not a view of anything yet. */
export const isWords = (text: string) =>
	readInput(text).kind === "words" && !/:\/\/|\.\S*\//.test(text);

/** Where the window has to be to show this again. Null when it can stay where it is. */
export function addressOf(
	{ text, filter, key, editing, inPane, newName }: View,
	{ user, links }: Links,
	phone: boolean,
): Address | null {
	if (key === PRIVATE || key === PRIVATE_SIGN_UP) {
		return null;
	}
	// On a phone nothing shows what is selected, except the sheet.
	const seen = inPane || !phone;
	const card = key === PREVIEW || undefined;
	const page =
		seen && Object.entries(SHOWN_AT).find(([, k]) => k === (card ? NEW : key));
	if (page) {
		return { to: page[0] as Page, search: newSearch({ name: newName, card }) };
	}
	// For a guest the address of a link asks to sign in, because they have their links for a week only.
	const link =
		seen && user ? links.find((l) => `link:${l.id}` === key) : undefined;
	return {
		to: "/",
		search: homeSearch({
			q: isWords(text) ? text : "",
			show: filter?.show,
			link: link && nameOf(link),
			edit: !!link && editing,
		}),
	};
}

/** Whether that is the address already, apart from what the window does not know about. */
export function isAt(
	{ to, search }: Address,
	at: { pathname: string; search: Raw },
) {
	const page = pageAt(at.pathname);
	if (to !== "/") {
		return (
			page === to && (to !== "/new" || isSame(search, newSearch(at.search)))
		);
	}
	return at.pathname === "/" && isSame(search, homeSearch(at.search));
}

const isSame = (a: object, b: object) =>
	JSON.stringify(a) === JSON.stringify(b);
