import { customAlphabet } from "nanoid";

export const HOUR = 36e5;
export const DAY = 24 * HOUR;
const MAX_ALIAS = 64;
const MAX_URL = 2000;
export const MAX_AT_ONCE = 50;
/** Ten years. */
export const MAX_HOURS = 87_600;

/** How long a browser keeps the links that someone made in it without an account. Short, because on a shared computer the next person sees them, and gets them by signing in. */
export const GUEST_DAYS = 7;

/** What a picture may weigh after the browser has made it smaller. */
export const MAX_PICTURE = 300_000;
/** How many of them one person can have. */
export const MAX_PICTURES = 100;
export const MAX_CARD_TITLE = 120;
export const MAX_CARD_TEXT = 300;

/** The pages of the app. Each one has a route. */
export const PAGES = [
	"about",
	"account",
	"appearance",
	"blogs",
	"domains",
	"login",
	"new",
	"shortcuts",
	"signup",
] as const;

/** Real paths, on every domain. */
const PATHS = new Set<string>([
	...PAGES,
	"_serverFn",
	"_vercel",
	"api",
	"assets",
	"sitemap.xml",
	"walls",
]);

/** Kept back on Teensy's own address only. */
const RESERVED = new Set([
	// The app links to these two short links.
	"ps",
	"vscode",

	// The example on the first screen.
	"goa-trip",

	// Kept back by the old app.
	"anuj",
	"gh",
	"google",
	"me",
	"mubin",
	"multiple",
	"protected",
	"rick",
	"rickroll",
	"success",
	"teensies",
	"wa",
	"zeno",
]);

const consonant = customAlphabet("bdfgjklmnprstvwyz", 1);
const vowel = customAlphabet("aeiou", 1);
const ending = customAlphabet("bdgklmnprstvxz", 1);

/** A name you can say out loud, such as "zumikvol". One of 120 million, so nobody finds links by guessing. */
export const newAlias = () =>
	[consonant, vowel, consonant, vowel, ending, consonant, vowel, ending]
		.map((letter) => letter())
		.join("");

// For new names only: 21 old links break these rules and must keep working.
export function aliasProblem(alias: string, onOwnDomain = false) {
	if (!alias) {
		return "Give it a name";
	}
	const odd = alias.match(/[^\w-]/u)?.[0];
	if (odd) {
		return `A name can’t have ${odd.trim() ? `“${odd}”` : "a space"} in it. Use letters, numbers, - and _`;
	}
	if (alias.length > MAX_ALIAS) {
		return `Use at most ${MAX_ALIAS} characters`;
	}
	// There, /Blogs is as closed as /blogs.
	const isPath = PATHS.has(onOwnDomain ? alias.toLowerCase() : alias);
	return isPath || (!onOwnDomain && RESERVED.has(alias))
		? `Teensy keeps /${alias} for itself`
		: "";
}

const PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/** `URL.parse`, which Safari has only since version 18. */
export function parseUrl(text: string) {
	try {
		return new URL(text);
	} catch {
		return null;
	}
}

/** The name in the address of a link. */
export const slugOf = (url: string) => {
	const path = new URL(url).pathname.slice(1).replace(/\/+$/, "");
	try {
		return decodeURIComponent(path);
	} catch {
		return path;
	}
};

/** The address to send a visitor to, or null when Teensy must not open it. */
export function safeDestination(url: string) {
	// A few old links were saved without a protocol.
	const text = url.trim();
	const parsed = parseUrl(
		/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`,
	);
	// Encoded, because a header with other characters in it fails.
	return parsed && PROTOCOLS.has(parsed.protocol) ? parsed.href : null;
}

/** What is wrong with a new destination, or "" when it is fine. */
export function urlProblem(url: string, ownHost: string) {
	const parsed = parseUrl(url);
	if (!(parsed && PROTOCOLS.has(parsed.protocol))) {
		return "Teensy opens web, email and phone links only";
	}
	if (url.length > MAX_URL) {
		return "That link is too long";
	}
	const host = parsed.host.replace(/^www\./, "");
	return host === ownHost.replace(/^www\./, "")
		? "That is already a Teensy link"
		: "";
}

/** Someone's own domain (`site`) that sends people back to itself would do so forever. */
export const loopProblem = (url: string, site?: string | null) =>
	site && parseUrl(url)?.hostname === site
		? `Choose an address that is not on ${site} itself`
		: "";

/** Adds the visitor's own query string to the destination, before its #fragment. */
export function withQuery(url: string, query: string) {
	const extra = query.replace(/^\?/, "");
	if (!(extra && /^https?:/i.test(url))) {
		return url;
	}
	const [address = "", ...fragment] = url.split("#");
	const joiner = address.includes("?")
		? /[?&]$/.test(address)
			? ""
			: "&"
		: "?";
	return [`${address}${joiner}${extra}`, ...fragment].join("#");
}

export const TAGS = ["utm_source", "utm_medium", "utm_campaign"] as const;
type Tag = (typeof TAGS)[number];

/** Sets one campaign tag of a web address, or removes it when `value` is empty. The rest stays as it was typed. */
export function withTag(url: string, tag: Tag, value: string) {
	const [address = "", ...fragment] = url.split("#");
	const [page, ...query] = address.split("?");
	const parts = query
		.join("?")
		.split("&")
		.filter((part) => part && part.split("=")[0] !== tag);
	if (value) {
		parts.push(`${tag}=${encodeURIComponent(value)}`);
	}
	return [[page, parts.join("&")].filter(Boolean).join("?"), ...fragment].join(
		"#",
	);
}

function asUrl(text: string) {
	if (
		/^(https?:\/\/[^\s.]+(\.|:\d)\S+|mailto:\S+@\S+|tel:\+?\d+)$/i.test(text)
	) {
		return text;
	}
	return /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text)
		? `https://${text}`
		: "";
}

/** An address without the quotes, brackets and stops that a message puts around it. */
function bare(part: string) {
	let text = part.replace(/^[(<"'“‘*]+/, "");
	for (;;) {
		const cut = text.replace(/[>"'”’*,.;:!?…]+$/, "");
		const closes = cut.split(")").length > cut.split("(").length;
		const next = closes && cut.endsWith(")") ? cut.slice(0, -1) : cut;
		if (next === text) {
			return text;
		}
		text = next;
	}
}

export type Typed =
	| { kind: "empty" }
	| { kind: "words"; text: string }
	| { kind: "url"; url: string; alias?: string }
	/** `guessed` is true when the country code was not typed. */
	| { kind: "phone"; url: string; number: string; guessed: boolean }
	| { kind: "many"; urls: string[] }
	| { kind: "refused"; why: string };

export type TypedLink = Extract<Typed, { kind: "url" | "phone" }>;
export const asLink = (typed: Typed): TypedLink | null =>
	typed.kind === "url" || typed.kind === "phone" ? typed : null;

/** Works out what was typed or pasted: a link, "name link", several links, a phone number, or words. */
export function readInput(raw: string): Typed {
	const text = raw.trim();
	if (!text) {
		return { kind: "empty" };
	}
	const parts = text.split(/\s+/);
	// A comma at the end of an address is from a list.
	const urls = parts.map((part) =>
		asUrl(parts.length > 1 ? part.replace(/[,;]+$/, "") : part),
	);
	const [first = "", second = ""] = urls;
	if (urls.length > 1 && urls.every(Boolean)) {
		return urls.length > MAX_AT_ONCE
			? { kind: "refused", why: `Paste at most ${MAX_AT_ONCE} links at once` }
			: { kind: "many", urls };
	}
	if (urls.length === 1 && first) {
		return { kind: "url", url: first };
	}
	if (parts.length === 2 && second) {
		return {
			kind: "url",
			url: second,
			alias: parts[0]?.replace(/^\/|:$/g, ""),
		};
	}
	// A message with links in it.
	const inside = parts
		.filter((part) => /https?:\/\//i.test(part))
		.flatMap((part) => asUrl(bare(part)) || []);
	if (parts.length > 2 && inside.length) {
		return readInput(inside.join(" "));
	}
	if (/^[a-z][a-z\d+.-]*:/i.test(text)) {
		return {
			kind: "refused",
			why: "Teensy opens web, email and phone links only",
		};
	}
	const digits = text.replace(/\D/g, "");
	if (
		/^\+?[\d\s()-]+$/.test(text) &&
		digits.length >= 10 &&
		digits.length <= 15
	) {
		// Ten digits without a country code is an Indian mobile number.
		const guessed = digits.length === 10 && !text.startsWith("+");
		const full = guessed ? `91${digits}` : digits;
		return {
			kind: "phone",
			url: `https://wa.me/${full}`,
			number: `+${full}`,
			guessed,
		};
	}
	return { kind: "words", text };
}
