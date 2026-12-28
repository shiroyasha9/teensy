import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { no } from "@/links/links.server";
import { currentUser, SIGNED_OUT } from "@/links/person.server";
import { db } from "@/server/db";
import { host } from "@/server/env";
import { takeTry } from "@/server/rate-limit";
import { canAddDomains } from "./dns.server";
import {
	addDomain,
	checkDomain,
	removeDomain,
	setHome,
} from "./domains.server";

// Each one asks other servers.
const LIMIT = { limit: 40, minutes: 10 };

/** Who is asking, or why they can't. */
async function asker() {
	const user = await currentUser();
	if (!user) {
		return SIGNED_OUT;
	}
	if (!canAddDomains) {
		return no("Teensy can’t add domains right now");
	}
	return (await takeTry(db, `domains:${user.id}`, LIMIT)) < 0
		? no("That was a lot of checks. Wait 10 minutes")
		: ({ ok: true, ownerId: user.id } as const);
}

const id = z.number().int().positive();

export const add = createServerFn({ method: "POST" })
	.validator(z.string().max(300))
	.handler(async ({ data }) => {
		const who = await asker();
		return who.ok
			? addDomain(db, { ownerId: who.ownerId, typed: data, host })
			: who;
	});

export const check = createServerFn({ method: "POST" })
	.validator(id)
	.handler(async ({ data }) => {
		const who = await asker();
		return who.ok ? checkDomain(db, who.ownerId, data) : who;
	});

export const setHomeUrl = createServerFn({ method: "POST" })
	.validator(z.object({ id, url: z.string().nullable() }))
	.handler(async ({ data }) => {
		const who = await asker();
		return who.ok ? setHome(db, { ...data, ownerId: who.ownerId, host }) : who;
	});

export const removeOwn = createServerFn({ method: "POST" })
	.validator(id)
	.handler(async ({ data }) => {
		const who = await asker();
		return who.ok ? removeDomain(db, who.ownerId, data) : who;
	});
