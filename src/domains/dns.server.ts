import { Resolver } from "node:dns/promises";
import { env, hasSamples } from "@/server/env";
import { needsAddress, partInFront } from "./rules";

const API = "https://api.vercel.com";
const WAIT = 8000;
// What Vercel documents for every project. It suggests a better value for each one, which `targetFor` asks for.
const ANY_ADDRESS = "76.76.21.21";
const ANY_NAME = "cname.vercel-dns.com";

const token = env.VERCEL_DOMAINS_TOKEN;
const project = process.env.VERCEL_PROJECT_ID;

/** Where every record counts as found, because the domains there are made up too. */
const pretend = hasSamples;
/** People can only add a domain where Teensy can connect it. */
export const canAddDomains = pretend || !!(token && project);

type Answer<T> = { status: number; body: T & { error?: { code?: string } } };
async function vercel<T>(
	method: string,
	path: string,
	data?: object,
): Promise<Answer<T>> {
	const response = await fetch(`${API}${path}`, {
		method,
		headers: {
			authorization: `Bearer ${token}`,
			"content-type": "application/json",
		},
		body: data && JSON.stringify(data),
		signal: AbortSignal.timeout(WAIT),
	});
	return { status: response.status, body: await response.json() };
}

type Ranked<T> = { rank: number; value: T }[];
type Config = {
	misconfigured: boolean;
	recommendedIPv4?: Ranked<string[]>;
	recommendedCNAME?: Ranked<string>;
};
const configOf = (name: string) =>
	vercel<Config>(
		"GET",
		`/v6/domains/${name}/config?projectIdOrName=${project}`,
	);

const best = <T>(list?: Ranked<T>) =>
	list?.toSorted((a, b) => a.rank - b.rank)[0]?.value;

/** What a domain has to point at to reach Teensy. */
export async function targetFor(name: string) {
	const bare = needsAddress(name);
	const config = pretend ? null : await configOf(name).catch(() => null);
	return (
		(bare
			? best(config?.body.recommendedIPv4)?.[0]
			: best(config?.body.recommendedCNAME)?.replace(/\.$/, "")) ??
		(bare ? ANY_ADDRESS : ANY_NAME)
	);
}

/** Reads the TXT records that only the owner of the domain can add, and gives a test for the one of an account. */
export async function readProofs(
	name: string,
): Promise<(proof: string) => boolean> {
	if (pretend) {
		return () => true;
	}
	// Not the resolver of the server, which remembers for a while that there was no record.
	const resolver = new Resolver({ timeout: 3000, tries: 2 });
	resolver.setServers(["1.1.1.1", "8.8.8.8"]);
	const records = await resolver.resolveTxt(`_teensy.${name}`).catch(() => []);
	const found = new Set(records.map((parts) => parts.join("")));
	return (proof) => found.has(proof);
}

type Proof = { type: string; domain: string; value: string };
type Connected =
	| { ok: true; pointed: boolean; alsoNeeds?: { name: string; value: string } }
	| { ok: false };

/** Tells Vercel to answer for this domain, and asks whether its records lead there. Safe to repeat. */
export async function connect(name: string): Promise<Connected> {
	if (pretend) {
		return { ok: true, pointed: true };
	}
	const domains = `/v9/projects/${project}/domains`;
	const added = await vercel("POST", `/v10/projects/${project}/domains`, {
		name,
	});
	// It answers 409 for a domain that this project has already, and for one that another project has.
	if (added.status !== 200 && added.status !== 409) {
		console.error("domain not added", added.status, added.body.error?.code);
		return { ok: false };
	}
	const state = await vercel<{ verified: boolean; verification?: Proof[] }>(
		"GET",
		`${domains}/${name}`,
	);
	if (state.status !== 200) {
		console.error("domain not found", state.status, state.body.error?.code);
		return { ok: false };
	}
	if (!state.body.verified) {
		const checked = await vercel<{ verified: boolean }>(
			"POST",
			`${domains}/${name}/verify`,
		);
		if (!checked.body.verified) {
			const txt = state.body.verification?.find((v) => v.type === "TXT");
			return {
				ok: true,
				pointed: false,
				alsoNeeds: txt && { name: partInFront(txt.domain), value: txt.value },
			};
		}
	}
	const config = await configOf(name);
	return { ok: true, pointed: config.body.misconfigured === false };
}

/** Whether Vercel has stopped answering for the domain. */
export async function disconnect(name: string) {
	if (pretend) {
		return true;
	}
	const { status } = await vercel(
		"DELETE",
		`/v9/projects/${project}/domains/${name}`,
	).catch(() => ({ status: 0 }));
	return status === 200 || status === 404;
}
