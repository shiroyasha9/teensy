import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { env, hasSamples, host } from "@/server/env";
import { giveBack, takeTry } from "@/server/rate-limit";
import { visitorKey } from "@/server/visitor";
import {
	forgetGuestLinks,
	guestLinkIds,
	rememberGuestLinks,
} from "./guest.server";
import {
	adoptLinks,
	createLinks,
	deleteAccount,
	deleteLinks,
	type Link,
	type LinkChange,
	listLinks,
	type NewLink,
	no,
	restoreLink,
	updateLink,
} from "./links.server";
import { MAX_AT_ONCE, MAX_HOURS, withQuery } from "./rules";
import { unlockLink } from "./unlock.server";

export type { Link, LinkChange, NewLink };
export type User = {
	name: string;
	email: string;
	image: string | null;
	since: number;
};

const CREATE_LIMIT = { person: 200, guest: 20, minutes: 60 };

const currentUser = async () =>
	(await auth.api.getSession({ headers: getRequest().headers }))?.user;

const SIGNED_OUT = no("You were signed out. Reload the page to sign in");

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

export const getHome = createServerFn().handler(async () => {
	const zone = timeZone();
	const found = await currentUser();
	const user: User | null = found
		? {
				name: found.name,
				email: found.email,
				image: found.image ?? null,
				since: found.createdAt.getTime(),
			}
		: null;
	const moved = found ? await bringGuestLinks(found.id) : 0;
	return {
		host,
		timeZone: zone,
		user,
		links: found ? await listLinks(db, found.id, zone) : [],
		/** How many links the person made before they signed in, just now added to theirs. */
		moved,
		sampleSignIn: hasSamples && !env.GOOGLE_ID,
	};
});

const password = z.string().max(200);
const hours = z.number().positive().max(MAX_HOURS);
const newLink = z.object({
	url: z.string(),
	alias: z.string().optional(),
	password: password.optional(),
	expiresInHours: hours.optional(),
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
		}),
	)
	.handler(async ({ data }) => {
		const user = await currentUser();
		return user
			? updateLink(db, { ...data, ownerId: user.id, host })
			: SIGNED_OUT;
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
		await deleteAccount(db, await requireUser());
	},
);

export const unlock = createServerFn({ method: "POST" })
	.validator(z.object({ slug: z.string(), password, query: z.string() }))
	.handler(async ({ data }) => {
		const { headers } = getRequest();
		const result = await unlockLink(db, {
			slug: data.slug,
			password: data.password,
			visitor: visitorKey(headers),
			userAgent: headers.get("user-agent"),
		});
		return result.ok
			? { ok: true as const, url: withQuery(result.url, data.query) }
			: result;
	});
