import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
	createLinks,
	deleteAccount,
	listLinks,
	restoreLink,
	updateLink,
} from "@/links/links.server";
import { unlockLink } from "@/links/unlock.server";
import { resolveAlias } from "@/links/visit.server";
import type { Db } from "@/server/db";
import { users } from "@/server/db/auth-schema";
import { domain, rateLimit, teensy } from "@/server/db/schema";
import {
	addDomain,
	checkDomain,
	listDomains,
	removeDomain,
	setHome,
} from "./domains.server";
import { DOMAIN_LIMIT, domainProblem, readDomain, recordsFor } from "./rules";
import { findSite } from "./site.server";

const host = "teensy.tech";
let client: PGlite;
let db: Db;
beforeAll(async () => {
	client = await PGlite.create();
	const local = drizzle(client, { casing: "camelCase" });
	await migrate(local, { migrationsFolder: "drizzle" });
	db = local as unknown as Db;
});
afterAll(() => client.close());
beforeEach(async () => {
	for (const table of [teensy, users, rateLimit]) {
		await db.delete(table);
	}
	await db.insert(users).values([
		{ id: "me", name: "Me", email: "me@example.com" },
		{ id: "you", name: "You", email: "you@example.com" },
	]);
});

async function claim(ownerId: string, typed: string) {
	const added = await addDomain(db, { ownerId, typed, host });
	if (!added.ok) {
		throw new Error(added.message);
	}
	return added.value;
}
async function own(ownerId: string, typed: string) {
	const { id } = await claim(ownerId, typed);
	expect((await checkDomain(db, ownerId, id)).ok).toBe(true);
	return id;
}
const create = (alias: string, name: string | null, ownerId = "me") =>
	createLinks(db, {
		links: [{ url: `https://example.com/${name}`, alias, domain: name }],
		ownerId,
		host,
	});

test("reads what people type as a domain", () => {
	expect(readDomain("https://Go.Example.com/some/path")).toBe("go.example.com");
	expect(readDomain(" example.co.in ")).toBe("example.co.in");
	for (const bad of ["", "hello", "127.0.0.1", "[::1]", "a b.com", "x@y"]) {
		expect(readDomain(bad)).toBeNull();
	}
	for (const bad of ["teensy.tech", "www.teensy.tech", "x.vercel.app"]) {
		expect(domainProblem(bad, host)).not.toBe("");
	}
	expect(domainProblem("notteensy.tech", host)).toBe("");
});
test("names the records from the part in front of the domain", () => {
	const names = (name: string) =>
		recordsFor({ name, proof: "p", target: "t" }).map((r) => r.name);
	expect(names("go.example.com")).toEqual(["go", "_teensy.go"]);
	expect(names("example.co.in")).toEqual(["@", "_teensy"]);
	expect(names("a.b.example.in")).toEqual(["a.b", "_teensy.a.b"]);
});
test("keeps the same name apart on each domain", async () => {
	await own("me", "go.example.com");
	expect((await create("sale", null)).ok).toBe(true);
	expect((await create("sale", "go.example.com")).ok).toBe(true);
	expect(await create("sale", "go.example.com")).toEqual({
		ok: false,
		message: "sale is taken",
	});
	const url = async (site: string | null) =>
		(await resolveAlias(db, "sale", site)) as { url?: string };
	expect((await url(null)).url).toBe("https://example.com/null");
	expect((await url("go.example.com")).url).toBe(
		"https://example.com/go.example.com",
	);
	expect((await resolveAlias(db, "sale", "other.com")).kind).toBe("missing");
});
test("opens nothing on a domain before it is proven", async () => {
	const { id } = await claim("me", "go.example.com");
	expect(await create("a", "go.example.com")).toMatchObject({ ok: false });
	await db.insert(teensy).values({
		slug: "a",
		url: "https://example.com",
		ownerId: "me",
		domainId: id,
	});
	expect((await resolveAlias(db, "a", "go.example.com")).kind).toBe("missing");
	expect(await findSite(db, "go.example.com")).toBeUndefined();
});
test("only the owner of a domain can use, check, change or remove it", async () => {
	const id = await own("me", "go.example.com");
	expect((await create("a", "go.example.com", "you")).ok).toBe(false);
	expect((await checkDomain(db, "you", id)).ok).toBe(false);
	expect((await removeDomain(db, "you", id)).ok).toBe(false);
	const home = { id, url: "https://a.com", host };
	expect((await setHome(db, { ...home, ownerId: "you" })).ok).toBe(false);
	expect((await setHome(db, { ...home, ownerId: "me" })).ok).toBe(true);
	await create("mine", null, "you");
	const [link] = await listLinks(db, "you", "UTC");
	const moved = await updateLink(db, {
		id: link?.id ?? 0,
		alias: "mine",
		url: "https://a.com",
		domain: "go.example.com",
		ownerId: "you",
		host,
	});
	expect(moved.ok).toBe(false);
});
test("anyone can claim a name, and whoever proved it keeps it while their record is there", async () => {
	await own("me", "go.example.com");
	const late = await claim("you", "go.example.com");
	// In tests every record counts as found, also the one of the first owner.
	expect((await checkDomain(db, "you", late.id)).ok).toBe(false);
	expect(await listDomains(db, "you")).toMatchObject([{ verified: false }]);
	expect(await listDomains(db, "me")).toMatchObject([{ verified: true }]);
});
test("a domain that changed hands goes to its new owner, without the old links", async () => {
	const old = await own("me", "go.example.com");
	await create("sale", "go.example.com");
	const { id, proof } = await claim("you", "go.example.com");
	const onlyYours = () => Promise.resolve((record: string) => record === proof);
	expect((await checkDomain(db, "you", id, onlyYours)).ok).toBe(true);
	expect(await listDomains(db, "me")).toMatchObject([{ verified: false }]);
	expect((await resolveAlias(db, "sale", "go.example.com")).kind).toBe(
		"missing",
	);
	// The first owner cannot take it back without their record.
	const again = await checkDomain(db, "me", old, onlyYours);
	expect(again).toMatchObject({ value: { domain: { verified: false } } });
	expect((await removeDomain(db, "me", old)).ok).toBe(true);
	expect(await findSite(db, "go.example.com")).toBeDefined();
});
test("refuses an address that leads back to the domain itself", async () => {
	const id = await own("me", "go.example.com");
	const url = "https://go.example.com/a";
	expect((await setHome(db, { id, url, host, ownerId: "me" })).ok).toBe(false);
	const link = { alias: "a", domain: "go.example.com" };
	const make = (more: { url: string; fallback?: string }) =>
		createLinks(db, { links: [{ ...link, ...more }], ownerId: "me", host });
	expect((await make({ url })).ok).toBe(false);
	expect((await make({ url: "https://a.com", fallback: url })).ok).toBe(false);
	expect((await make({ url: "https://example.com" })).ok).toBe(true);
});
test("stops at the limit", async () => {
	const adds = Array.from({ length: DOMAIN_LIMIT + 2 }, (_, i) =>
		addDomain(db, { ownerId: "me", typed: `d${i}.example.com`, host }),
	);
	await Promise.all(adds);
	expect(await listDomains(db, "me")).toHaveLength(DOMAIN_LIMIT);
});
test("moves a link to another domain, unless its name is used there", async () => {
	await own("me", "go.example.com");
	await create("a", null);
	await create("b", null);
	await create("b", "go.example.com");
	const links = await listLinks(db, "me", "UTC");
	const move = (alias: string) =>
		updateLink(db, {
			id: links.find((l) => l.alias === alias && !l.domain)?.id ?? 0,
			alias,
			url: "https://a.com",
			domain: "go.example.com",
			ownerId: "me",
			host,
		});
	expect(await move("a")).toMatchObject({
		ok: true,
		value: { domain: "go.example.com" },
	});
	expect((await move("b")).ok).toBe(false);
	expect((await resolveAlias(db, "a", null)).kind).toBe("missing");
});
test("a removed domain takes its links with it, and none of them turn up on Teensy", async () => {
	const id = await own("me", "go.example.com");
	await create("a", "go.example.com");
	await create("b", null);
	expect((await removeDomain(db, "me", id)).ok).toBe(true);
	expect(await listLinks(db, "me", "UTC")).toMatchObject([{ alias: "b" }]);
	expect((await resolveAlias(db, "a", null)).kind).toBe("missing");
	expect(await findSite(db, "go.example.com")).toBeUndefined();
});
test("a link of a removed domain cannot be brought back on Teensy", async () => {
	const id = await own("me", "go.example.com");
	// Teensy keeps this name for itself.
	await create("login", "go.example.com");
	const [link] = await listLinks(db, "me", "UTC");
	await removeDomain(db, "me", id);
	expect((await restoreLink(db, "me", link?.id ?? 0)).ok).toBe(false);
	expect((await resolveAlias(db, "login", null)).kind).toBe("missing");
});
test("unlocks the link of the site it was asked on", async () => {
	await own("me", "go.example.com");
	const locked = (name: string | null, password: string) =>
		createLinks(db, {
			links: [{ url: "https://a.com", alias: "x", password, domain: name }],
			ownerId: "me",
			host,
		});
	await locked(null, "one");
	await locked("go.example.com", "two");
	const unlock = (site: string | null, password: string) =>
		unlockLink(db, { slug: "x", site, password, visitor: "v", userAgent: "" });
	expect((await unlock("go.example.com", "one")).ok).toBe(false);
	expect((await unlock("go.example.com", "two")).ok).toBe(true);
	expect((await unlock(null, "one")).ok).toBe(true);
});
test("deletes the domains with the account", async () => {
	await own("me", "go.example.com");
	await create("a", "go.example.com");
	await deleteAccount(db, "me");
	expect(await db.$count(domain)).toBe(0);
	expect(await db.$count(teensy)).toBe(0);
});
