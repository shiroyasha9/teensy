import { parseUrl } from "@/links/rules";

/** How many domains one person can add. A paid plan would raise it here. */
export const DOMAIN_LIMIT = 3;

export type OwnDomain = {
	id: number;
	name: string;
	proof: string;
	target: string;
	verified: boolean;
	homeUrl: string | null;
};

export type DnsRecord = {
	type: "TXT" | "CNAME" | "A";
	name: string;
	value: string;
};
export type FoundRecord = DnsRecord & { found: boolean };

const PLAIN = /^([a-z\d]([a-z\d-]{0,61}[a-z\d])?\.)+[a-z][a-z\d-]*[a-z\d]$/;

/** Reads "https://Go.Example.com/" as "go.example.com". Null when it is not a domain. */
export function readDomain(text: string) {
	const typed = text.trim();
	const name = parseUrl(
		/^https?:\/\//i.test(typed) ? typed : `https://${typed}`,
	)?.hostname.replace(/\.$/, "");
	return name && name.length <= 253 && PLAIN.test(name) ? name : null;
}

export function domainProblem(name: string | null, ownHost: string) {
	if (!name) {
		return "Type a domain, such as go.example.com";
	}
	const own = ownHost.replace(/:\d+$/, "").replace(/^www\./, "");
	return [own, "teensy.tech", "vercel.app", "localhost"].some(
		(host) => name === host || name.endsWith(`.${host}`),
	)
		? "Use a domain that belongs to you"
		: "";
}

/** "example.com" and "example.co.in" have no part in front, "go.example.com" has "go". */
export function partInFront(name: string) {
	const parts = name.split(".");
	const [country = "", second = ""] = parts.toReversed();
	const ending =
		country.length === 2 && /^(ac|co|com|edu|gen|gov|net|or|org)$/.test(second)
			? 2
			: 1;
	return parts.slice(0, -(ending + 1)).join(".");
}

/** What the owner of a domain has to add where they bought it. */
export function recordsFor({
	name,
	proof,
	target,
}: Pick<OwnDomain, "name" | "proof" | "target">): [
	points: DnsRecord,
	proves: DnsRecord,
] {
	const front = partInFront(name);
	return [
		{
			type: /^[\d.]+$/.test(target) ? "A" : "CNAME",
			name: front || "@",
			value: target,
		},
		{
			type: "TXT",
			name: ["_teensy", front].filter(Boolean).join("."),
			value: proof,
		},
	];
}

/** Only a domain with nothing in front of it cannot have a CNAME record. */
export const needsAddress = (name: string) => !partInFront(name);
