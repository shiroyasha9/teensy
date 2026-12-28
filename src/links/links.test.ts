import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/server/db";
import { users } from "@/server/db/auth-schema";
import { expiredTeensy, rateLimit, teensy, visit } from "@/server/db/schema";
import { openIds, sealIds } from "./guest.server";
import {
	adoptLinks,
	createLinks,
	deleteAccount,
	deleteLinks,
	listLinks,
	restoreLink,
	updateLink,
} from "./links.server";
import { unlockLink } from "./unlock.server";
import { openLink, recordVisit, resolveAlias } from "./visit.server";

const HOUR = 36e5;
const CHROME =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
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
	for (const table of [teensy, users, expiredTeensy, rateLimit]) {
		await db.delete(table);
	}
	await db.insert(users).values([
		{ id: "me", name: "Me", email: "me@example.com" },
		{ id: "you", name: "You", email: "you@example.com" },
	]);
});

type Row = Partial<typeof teensy.$inferInsert>;
async function add(slug: string, row: Row = {}) {
	const [made] = await db
		.insert(teensy)
		.values({ slug, url: `https://example.com/${slug}`, ownerId: "me", ...row })
		.returning();
	if (!made) {
		throw new Error("no row");
	}
	return made;
}
const read = async (id: number) =>
	(await db.select().from(teensy).where(eq(teensy.id, id)))[0];
const unlock = (slug: string, password: string, visitor = "a") =>
	unlockLink(db, { slug, password, visitor, userAgent: CHROME });

describe("opening a link", () => {
	test("tells apart two names that differ only in capitals", async () => {
		await add("Talk", { url: "https://a.com" });
		await add("talk", { url: "https://b.com" });
		expect(await resolveAlias(db, "Talk")).toMatchObject({
			url: "https://a.com/",
		});
		expect(await resolveAlias(db, "talk")).toMatchObject({
			url: "https://b.com/",
		});
	});
	test("still finds old names that break today's rules", async () => {
		await add("a/b c.d");
		expect((await resolveAlias(db, "a/b c.d")).kind).toBe("open");
	});
	test("says expired for a past end date and for links the old app moved away", async () => {
		await add("sale", { expiresAt: new Date(Date.now() - HOUR) });
		await db
			.insert(expiredTeensy)
			.values({ slug: "gone", url: "https://a.com" });
		expect(await resolveAlias(db, "sale")).toEqual({ kind: "expired" });
		expect(await resolveAlias(db, "gone")).toEqual({ kind: "expired" });
		expect(await resolveAlias(db, "nope")).toEqual({ kind: "missing" });
	});
	test("never sends a visitor to a script address", async () => {
		await add("bad", { url: "javascript:alert(1)" });
		expect(await resolveAlias(db, "bad")).toEqual({ kind: "blocked" });
	});
});

describe("the answer to a visitor", () => {
	const visit = (
		path: string,
		init?: { method?: string; headers?: Record<string, string> },
	) =>
		openLink(
			db,
			new Request(`https://${host}${path}`, {
				...init,
				headers: { "user-agent": CHROME, ...init?.headers },
			}),
		);
	const visits = async () => {
		await Bun.sleep(20);
		return (await listLinks(db, "me", "UTC"))[0]?.total;
	};
	test("is a redirect that nobody may cache, with the visitor's own query", async () => {
		await add("a b", { url: "https://a.com/?x=1#top" });
		const answer = await visit("/a%20b/?utm=2");
		expect(answer?.status).toBe(307);
		expect(answer?.headers.get("location")).toBe(
			"https://a.com/?x=1&utm=2#top",
		);
		expect(answer?.headers.get("cache-control")).toBe("no-store");
		expect(await visits()).toBe(1);
	});
	test("does not count a check or a browser that guesses ahead", async () => {
		await add("a");
		expect((await visit("/a", { method: "HEAD" }))?.status).toBe(307);
		const guess = await visit("/a", {
			headers: { "sec-purpose": "prefetch;prerender" },
		});
		expect(guess?.status).toBe(503);
		expect(await visits()).toBe(0);
	});
	test("is a page when the link can't go straight through", async () => {
		await add("old", { password: "hunter22" });
		expect(await visit("/old")).toBeNull();
		expect(await visit("/nope")).toBeNull();
		expect(await visit("/%00")).toBeNull();
	});
	test("encodes a destination in another script", async () => {
		await add("a", { url: "https://hi.wikipedia.org/wiki/भारत" });
		expect((await visit("/a"))?.headers.get("location")).toBe(
			"https://hi.wikipedia.org/wiki/%E0%A4%AD%E0%A4%BE%E0%A4%B0%E0%A4%A4",
		);
	});
});

describe("a link with a password", () => {
	test("gives away neither destination nor password before it is unlocked", async () => {
		await add("old", { password: "hunter22" });
		await createLinks(db, {
			links: [
				{ url: "https://secret.com", alias: "new", password: "hunter22" },
			],
			ownerId: "me",
			host,
		});
		expect(await resolveAlias(db, "old")).toEqual({ kind: "locked" });
		expect(await resolveAlias(db, "new")).toEqual({ kind: "locked" });
		expect(JSON.stringify(await listLinks(db, "me", "UTC"))).not.toContain(
			"hunter22",
		);
	});
	test("stores a hash, and replaces an old plain text password on first use", async () => {
		const old = await add("old", { password: "hunter22" });
		expect(await unlock("old", "hunter22")).toEqual({ ok: true, url: old.url });
		const after = await read(old.id);
		// Empty would make the old app think that the link is open.
		expect(after?.password).toBeTruthy();
		expect(after?.password).not.toContain("hunter22");
		expect(after?.passwordHash).not.toContain("hunter22");
		expect((await unlock("old", "hunter22")).ok).toBe(true);
		expect((await unlock("old", "wrong")).ok).toBe(false);
	});
	test("stops one visitor after 10 wrong tries, also with the right password", async () => {
		await add("old", { password: "hunter22" });
		expect(await unlock("old", "x")).toEqual({ ok: false, left: 9 });
		for (let i = 0; i < 9; i++) {
			await unlock("old", "x");
		}
		expect(await unlock("old", "hunter22")).toEqual({ ok: false, left: 0 });
		expect((await unlock("old", "hunter22", "someone else")).ok).toBe(true);
	});
	test("keeps letting people in after many right passwords or one stubborn visitor", async () => {
		await add("old", { password: "hunter22" });
		for (let i = 0; i < 65; i++) {
			await unlock("old", "wrong", "stubborn");
		}
		for (let i = 0; i < 65; i++) {
			expect((await unlock("old", "hunter22", `person ${i}`)).ok).toBe(true);
		}
	}, 20_000);
});

describe("creating links", () => {
	const create = (links: Parameters<typeof createLinks>[1]["links"]) =>
		createLinks(db, { links, ownerId: "me", host });
	test("says so when a name is taken, and makes none of the batch", async () => {
		await add("docs", { ownerId: "you" });
		const result = await create([
			{ url: "https://a.com", alias: "first" },
			{ url: "https://b.com", alias: "docs" },
		]);
		expect(result).toMatchObject({
			ok: false,
			message: "docs is taken",
		});
		expect((await resolveAlias(db, "first")).kind).toBe("missing");
	});
	test("refuses script addresses, Teensy itself and reserved names", async () => {
		for (const link of [
			{ url: "javascript:alert(1)" },
			{ url: "https://teensy.tech/x" },
			{ url: "https://a.com", alias: "api" },
		]) {
			expect((await create([link])).ok).toBe(false);
		}
	});
	test("can reuse the name of an expired link, and keeps the old visits", async () => {
		const old = await add("sale", { expiresAt: new Date(Date.now() - HOUR) });
		await recordVisit(db, old.id, CHROME);
		expect((await create([{ url: "https://new.com", alias: "sale" }])).ok).toBe(
			true,
		);
		expect(await resolveAlias(db, "sale")).toMatchObject({
			url: "https://new.com/",
		});
		expect(await db.$count(visit, eq(visit.teensyId, old.id))).toBe(1);
	});
});

describe("other people's links", () => {
	test("can't be listed, changed, deleted or brought back", async () => {
		const theirs = await add("theirs", { ownerId: "you" });
		expect(await listLinks(db, "me", "UTC")).toEqual([]);
		const change = { id: theirs.id, alias: "mine", url: "https://evil.com" };
		expect((await updateLink(db, { ...change, ownerId: "me", host })).ok).toBe(
			false,
		);
		await deleteLinks(db, "me", [theirs.id]);
		expect((await restoreLink(db, "me", theirs.id)).ok).toBe(false);
		expect(await read(theirs.id)).toEqual(theirs);
	});
	test("stay when an account is deleted", async () => {
		await add("mine");
		await add("theirs", { ownerId: "you" });
		await add("nobody", { ownerId: null });
		await deleteAccount(db, "me");
		expect((await resolveAlias(db, "mine")).kind).toBe("missing");
		expect((await resolveAlias(db, "theirs")).kind).toBe("open");
		expect((await resolveAlias(db, "nobody")).kind).toBe("open");
	});
});

describe("changing links", () => {
	test("an edit keeps the password and end date unless they are changed", async () => {
		const link = await add("a", {
			password: "hunter22",
			expiresAt: new Date(Date.now() + HOUR),
		});
		const edit = {
			id: link.id,
			alias: "b",
			url: link.url,
			ownerId: "me",
			host,
		};
		await updateLink(db, edit);
		expect(await read(link.id)).toMatchObject({
			slug: "b",
			password: "hunter22",
			expiresAt: link.expiresAt,
		});
		await updateLink(db, { ...edit, password: null, expiresInHours: null });
		expect(await read(link.id)).toMatchObject({
			password: null,
			passwordHash: null,
			expiresAt: null,
		});
	});
	test("a rename can't take a name in use, and an old odd name can stay", async () => {
		await add("docs", { ownerId: "you" });
		const odd = await add("me");
		const edit = { id: odd.id, url: "https://new.com", ownerId: "me", host };
		expect(await updateLink(db, { ...edit, alias: "docs" })).toMatchObject({
			ok: false,
			message: "docs is taken",
		});
		expect((await updateLink(db, { ...edit, alias: "me" })).ok).toBe(true);
	});
	test("a deleted link stops working, and undo brings it back with its visits", async () => {
		const link = await add("a");
		await recordVisit(db, link.id, CHROME);
		await deleteLinks(db, "me", [link.id]);
		expect((await resolveAlias(db, "a")).kind).toBe("missing");
		await restoreLink(db, "me", link.id);
		expect((await listLinks(db, "me", "UTC"))[0]?.total).toBe(1);
	});
	test("undo says no when the name was taken in the meantime", async () => {
		const link = await add("a");
		await deleteLinks(db, "me", [link.id]);
		await add("a", { ownerId: "you" });
		expect((await restoreLink(db, "me", link.id)).ok).toBe(false);
	});
	test("undo works when the link that took the name has expired", async () => {
		const link = await add("a");
		await deleteLinks(db, "me", [link.id]);
		await add("a", { ownerId: "you", expiresAt: new Date(Date.now() - HOUR) });
		expect((await restoreLink(db, "me", link.id)).ok).toBe(true);
		expect(await resolveAlias(db, "a")).toMatchObject({ url: link.url });
	});
});

describe("links made before signing in", () => {
	test("move to the account, and nobody else's links do", async () => {
		const guest = await add("guest", { ownerId: null });
		const gone = await add("gone", { ownerId: null, deletedAt: new Date() });
		const yours = await add("yours", { ownerId: "you" });
		const other = await add("other", { ownerId: null });
		const ids = [guest.id, gone.id, yours.id];
		expect(await adoptLinks(db, "me", ids)).toBe(1);
		expect((await read(guest.id))?.ownerId).toBe("me");
		expect((await read(gone.id))?.ownerId).toBeNull();
		expect((await read(yours.id))?.ownerId).toBe("you");
		expect((await read(other.id))?.ownerId).toBeNull();
	});
	test("are only read from a cookie that this server signed", () => {
		const sealed = sealIds([7, 12]);
		expect(openIds(sealed)).toEqual([7, 12]);
		expect(openIds(sealed.replace("12", "13"))).toEqual([]);
		expect(openIds("7.12")).toEqual([]);
		expect(openIds(undefined)).toEqual([]);
	});
});

test("counts people, not bots, on the right day of the owner's time zone", async () => {
	const link = await add("a");
	await recordVisit(db, link.id, CHROME);
	await recordVisit(db, link.id, "Slackbot-LinkExpanding 1.0");
	await db.insert(visit).values([
		{ teensyId: link.id, createdAt: new Date(Date.now() - 24 * HOUR) },
		{ teensyId: link.id, createdAt: new Date(Date.now() - 90 * 24 * HOUR) },
	]);
	const [seen] = await listLinks(db, "me", "Asia/Kolkata");
	expect(seen?.total).toBe(3);
	expect(seen?.days.slice(-2)).toEqual([1, 1]);
	expect(seen?.days.reduce((a, b) => a + b, 0)).toBe(2);
});
