import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { canAddDomains } from "@/domains/dns.server";
import { listDomains, releaseAll } from "@/domains/domains.server";
import { knownSite } from "@/domains/site.server";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { env, hasSamples, hasUsernames, host } from "@/server/env";
import { giveBack, takeTry } from "@/server/rate-limit";
import { NO_ADDRESS } from "@/server/username";
import { visitorKey } from "@/server/visitor";
import { savePassword, waysIn } from "@/server/ways-in";
import {
	forgetGuestLinks,
	guestLinkIds,
	rememberGuestLinks,
} from "./guest.server";
import {
	adoptLinks,
	type Card,
	type CardChange,
	createLinks,
	deleteAccount,
	deleteLinks,
	type Link,
	type LinkChange,
	listGuestLinks,
	listLinks,
	type NewLink,
	no,
	restoreLink,
	updateLink,
} from "./links.server";
import { currentSession, currentUser, SIGNED_OUT } from "./person.server";
import {
	MAX_AT_ONCE,
	MAX_CARD_TEXT,
	MAX_CARD_TITLE,
	MAX_HOURS,
	MAX_PICTURE,
	newAlias,
	withQuery,
} from "./rules";
import { unlockLink } from "./unlock.server";

export type { Card, CardChange, Link, LinkChange, NewLink };
export type User = {
	name: string;
	/** What they sign in with: the address of their Google account, or the username. */
	handle: string;
	image: string | null;
	since: number;
	username: string | null;
	google: boolean;
	password: boolean;
	/** When this session began. */
	signedInAt: number;
};

const CREATE_LIMIT = { person: 200, guest: 20, minutes: 60 };
const UPDATE_LIMIT = { limit: 300, minutes: 60 };

async function requireUser() {
	const user = await currentUser();
	if (!user) {
		throw new Error("Sign in first");
	}
	return user.id;
}

function timeZone() {
	const zone = getRequest().headers.get("x-vercel-ip-timezone");
	try {
		// Not Intl.supportedValuesOf: it knows Calcutta but not Kolkata.
		return Intl.DateTimeFormat("en", {
			timeZone: zone ?? undefined,
		}).resolvedOptions().timeZone;
	} catch {
		return "UTC";
	}
}

async function bringGuestLinks(ownerId: string) {
	const ids = guestLinkIds();
	if (!ids.length) {
		return 0;
	}
	const moved = await adoptLinks(db, ownerId, ids);
	forgetGuestLinks();
	return moved;
}

function guestLinks(): Promise<Link[]> {
	const ids = guestLinkIds();
	return ids.length ? listGuestLinks(db, ids) : Promise.resolve([]);
}

export type Home = Awaited<ReturnType<typeof getHome>>;
export const getHome = createServerFn().handler(async () => {
	const zone = timeZone();
	const session = await currentSession();
	const found = session?.user;
	const moved = found ? await bringGuestLinks(found.id) : 0;
	const [links, domains, ways] = found
		? await Promise.all([
				listLinks(db, found.id, zone),
				canAddDomains ? listDomains(db, found.id) : [],
				waysIn(db, found.id),
			])
		: [await guestLinks(), [], null];
	const user: User | null =
		session && ways
			? {
					name: session.user.name,
					handle: session.user.email.endsWith(NO_ADDRESS)
						? `@${session.user.username}`
						: session.user.email,
					image: session.user.image || null,
					since: session.user.createdAt.getTime(),
					username: session.user.username ?? null,
					...ways,
					signedInAt: session.session.createdAt.getTime(),
				}
			: null;
	return {
		host,
		timeZone: zone,
		user,
		links,
		domains,
		canAddDomains,
		/** How many links the person made before they signed in, just now added to theirs. */
		moved,
		sampleSignIn: hasSamples && !env.GOOGLE_ID,
		hasUsernames,
		/** For a form that is on the page when it opens, so that the server and the browser show the same one. */
		firstAlias: newAlias(),
	};
});

const password = z.string().max(200);
const hours = z.number().positive().max(MAX_HOURS);
const card = z.object({
	title: z.string().trim().max(MAX_CARD_TITLE),
	text: z.string().trim().max(MAX_CARD_TEXT),
	// Base64 is a third longer than the bytes.
	picture: z
		.base64()
		.max(MAX_PICTURE * 1.4)
		.nullable()
		.optional(),
});
const newLink = z.object({
	url: z.string(),
	alias: z.string().optional(),
	password: password.optional(),
	expiresInHours: hours.optional(),
	fallback: z.string().optional(),
	domain: z.string().nullable().optional(),
	card: card.optional(),
});

export const create = createServerFn({ method: "POST" })
	.validator(
		z.object({
			links: z.array(newLink).min(1).max(MAX_AT_ONCE),
			signedIn: z.boolean(),
		}),
	)
	.handler(async ({ data: { links, signedIn } }) => {
		const user = await currentUser();
		if (signedIn && !user) {
			return SIGNED_OUT;
		}
		const key = user
			? `create:${user.id}`
			: `create:${visitorKey(getRequest().headers)}`;
		const limit = user ? CREATE_LIMIT.person : CREATE_LIMIT.guest;
		const left = await takeTry(
			db,
			key,
			{ limit, minutes: CREATE_LIMIT.minutes },
			links.length,
		);
		if (left < 0) {
			await giveBack(db, key, links.length);
			return no(
				user
					? `You can create ${limit} links an hour. Try again later`
					: `You can create ${limit} links an hour without an account. Sign in for more`,
			);
		}
		const result = await createLinks(db, {
			links,
			ownerId: user?.id ?? null,
			host,
		});
		if (!result.ok) {
			// One try stays used: hashing the passwords cost something.
			await giveBack(db, key, links.length - 1);
		} else if (!user) {
			rememberGuestLinks(result.value.map((l) => l.id));
		}
		return result;
	});

const id = z.number().int().positive();

export const update = createServerFn({ method: "POST" })
	.validator(
		z.object({
			id,
			alias: z.string(),
			url: z.string(),
			password: password.min(1).nullable().optional(),
			expiresInHours: hours.nullable().optional(),
			fallback: z.string().nullable().optional(),
			domain: z.string().nullable().optional(),
			card: card.nullable().optional(),
		}),
	)
	.handler(async ({ data }) => {
		const user = await currentUser();
		if (!user) {
			return SIGNED_OUT;
		}
		return (await takeTry(db, `update:${user.id}`, UPDATE_LIMIT)) < 0
			? no("That was a lot of changes. Try again later")
			: updateLink(db, { ...data, ownerId: user.id, host });
	});

export const remove = createServerFn({ method: "POST" })
	.validator(z.array(id).min(1).max(MAX_AT_ONCE))
	.handler(async ({ data }) => deleteLinks(db, await requireUser(), data));

export const restore = createServerFn({ method: "POST" })
	.validator(id)
	.handler(async ({ data }) => {
		const user = await currentUser();
		return user ? restoreLink(db, user.id, data) : SIGNED_OUT;
	});

export const removeAccount = createServerFn({ method: "POST" }).handler(
	async () => {
		const ownerId = await requireUser();
		if (!(await releaseAll(db, ownerId))) {
			throw new Error("A domain is still connected");
		}
		await deleteAccount(db, ownerId);
	},
);

export const changePassword = createServerFn({ method: "POST" })
	.validator(
		z.object({
			username: z.string().max(100).optional(),
			current: password.optional(),
			password,
		}),
	)
	.handler(async ({ data }) => {
		if (!hasUsernames) {
			throw new Error("Only Google sign-in is on here");
		}
		const session = await currentSession();
		return session ? savePassword(db, auth, session, data) : SIGNED_OUT;
	});

export const unlock = createServerFn({ method: "POST" })
	.validator(z.object({ slug: z.string(), password, query: z.string() }))
	.handler(async ({ data }) => {
		const request = getRequest();
		const { headers } = request;
		const result = await unlockLink(db, {
			slug: data.slug,
			site: await knownSite(db, request),
			password: data.password,
			visitor: visitorKey(headers),
			userAgent: headers.get("user-agent"),
		});
		return result.ok
			? { ok: true as const, url: withQuery(result.url, data.query) }
			: result;
	});
