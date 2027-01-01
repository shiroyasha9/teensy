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
import {
	expiredTeensy,
	picture,
	rateLimit,
	teensy,
	visit,
} from "@/server/db/schema";
import { openIds, sealIds } from "./guest.server";
import {
	adoptLinks,
	createLinks,
	deleteAccount,
	deleteLinks,
	listGuestLinks,
	listLinks,
	restoreLink,
	updateLink,
} from "./links.server";
import { MAX_PICTURES } from "./rules";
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
	unlockLink(db, { slug, site: null, password, visitor, userAgent: CHROME });

describe("opening a link", () => {
	test("tells apart two names that differ only in capitals", async () => {
		await add("Talk", { url: "https://a.com" });
		await add("talk", { url: "https://b.com" });
		expect(await resolveAlias(db, "Talk", null)).toMatchObject({
			url: "https://a.com/",
		});
		expect(await resolveAlias(db, "talk", null)).toMatchObject({
			url: "https://b.com/",
		});
	});
	test("still finds old names that break today's rules", async () => {
		await add("a/b c.d");
		expect((await resolveAlias(db, "a/b c.d", null)).kind).toBe("open");
	});
	test("says expired for a past end date and for links the old app moved away", async () => {
		await add("sale", { expiresAt: new Date(Date.now() - HOUR) });
		await db
			.insert(expiredTeensy)
			.values({ slug: "gone", url: "https://a.com" });
		expect(await resolveAlias(db, "sale", null)).toEqual({ kind: "expired" });
		expect(await resolveAlias(db, "gone", null)).toEqual({ kind: "expired" });
		expect(await resolveAlias(db, "nope", null)).toEqual({ kind: "missing" });
	});
	test("never sends a visitor to a script address", async () => {
		await add("bad", { url: "javascript:alert(1)" });
		expect(await resolveAlias(db, "bad", null)).toEqual({ kind: "blocked" });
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
			null,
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
				{ url: "https://secret.com", alias: "fresh", password: "hunter22" },
			],
			ownerId: "me",
			host,
		});
		expect(await resolveAlias(db, "old", null)).toEqual({
			kind: "locked",
			card: null,
		});
		expect(await resolveAlias(db, "fresh", null)).toEqual({
			kind: "locked",
			card: null,
		});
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
		expect((await resolveAlias(db, "first", null)).kind).toBe("missing");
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
		expect(await resolveAlias(db, "sale", null)).toMatchObject({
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
		expect((await resolveAlias(db, "mine", null)).kind).toBe("missing");
		expect((await resolveAlias(db, "theirs", null)).kind).toBe("open");
		expect((await resolveAlias(db, "nobody", null)).kind).toBe("open");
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
		expect((await resolveAlias(db, "a", null)).kind).toBe("missing");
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
		expect(await resolveAlias(db, "a", null)).toMatchObject({ url: link.url });
	});
});

describe("links made before signing in", () => {
	test("show to their maker and move to the account, and nobody else's links do", async () => {
		const guest = await add("guest", { ownerId: null });
		const gone = await add("gone", { ownerId: null, deletedAt: new Date() });
		const yours = await add("yours", { ownerId: "you" });
		const other = await add("other", { ownerId: null });
		const ids = [guest.id, gone.id, yours.id];
		const shown = await listGuestLinks(db, ids);
		expect(shown.map((l) => l.alias)).toEqual(["guest"]);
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

describe("the second address of a link that expires", () => {
	const past = new Date(Date.now() - HOUR);
	const next = "https://example.com/next";
	test("opens it once the link has expired, without a password", async () => {
		await add("sale", { expiresAt: past, fallbackUrl: next });
		await add("vip", { expiresAt: past, fallbackUrl: next, password: "x" });
		await add("soon", {
			expiresAt: new Date(Date.now() + HOUR),
			fallbackUrl: next,
			password: "x",
		});
		for (const slug of ["sale", "vip"]) {
			expect(await resolveAlias(db, slug, null)).toMatchObject({
				kind: "open",
				url: next,
			});
		}
		expect((await resolveAlias(db, "soon", null)).kind).toBe("locked");
	});
	test("never opens a script address", async () => {
		await add("bad", { expiresAt: past, fallbackUrl: "javascript:alert(1)" });
		expect((await resolveAlias(db, "bad", null)).kind).toBe("expired");
		const made = await createLinks(db, {
			links: [
				{
					url: "https://a.com",
					expiresInHours: 1,
					fallback: "javascript:alert(1)",
				},
			],
			ownerId: "me",
			host,
		});
		expect(made.ok).toBe(false);
	});
	test("keeps the name, which other expired links give up", async () => {
		await add("kept", { expiresAt: past, fallbackUrl: next });
		await add("free", { expiresAt: past });
		const take = (alias: string) =>
			createLinks(db, {
				links: [{ url: "https://a.com", alias }],
				ownerId: "you",
				host,
			});
		expect((await take("kept")).ok).toBe(false);
		expect((await take("free")).ok).toBe(true);
	});
	test("goes away with the expiry", async () => {
		const { id } = await add("sale", { expiresAt: past, fallbackUrl: next });
		const change = { id, alias: "sale", url: "https://a.com", ownerId: "me" };
		const same = await updateLink(db, { ...change, host });
		expect(same).toMatchObject({ value: { fallback: next } });
		const open = await updateLink(db, {
			...change,
			expiresInHours: null,
			host,
		});
		expect(open).toMatchObject({ value: { fallback: null, expiresAt: null } });
	});
});

describe("what chats show of a link", () => {
	const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString(
		"base64",
	);
	const make = (ownerId: string | null, image = JPEG) =>
		createLinks(db, {
			links: [
				{
					url: "https://example.com/party",
					alias: "party",
					card: { title: '"><script>', text: "Bring snacks", picture: image },
				},
			],
			ownerId,
			host,
		});
	const ask = (userAgent: string) =>
		openLink(
			db,
			new Request(`https://${host}/party`, {
				headers: { "user-agent": userAgent },
			}),
			null,
		);
	test("gives chats the card, and everyone else the page", async () => {
		await make("me");
		const chat = await ask("WhatsApp/2.23.20.0");
		const page = await chat?.text();
		expect(chat?.status).toBe(200);
		expect(page).toContain('property="og:description" content="Bring snacks"');
		expect(page).toMatch(/og:image" content="[^"]+\/api\/pictures\/[\w-]{21}"/);
		expect(page).not.toContain("<script>");
		const people = [CHROME, "Googlebot/2.1", `${CHROME} [Pinterest/iOS]`];
		for (const userAgent of people) {
			expect((await ask(userAgent))?.status).toBe(307);
		}
	});
	test("sends chats to the page itself when there is no card", async () => {
		await add("party");
		expect((await ask("Slackbot-LinkExpanding 1.0"))?.status).toBe(307);
	});
	test("needs an account and a real JPEG", async () => {
		expect((await make(null)).ok).toBe(false);
		const svg = Buffer.from("<svg onload=alert(1)>").toString("base64");
		expect((await make("me", svg)).ok).toBe(false);
		const heavy = Buffer.concat([
			Buffer.from([0xff, 0xd8, 0xff]),
			Buffer.alloc(300_000),
		]).toString("base64");
		expect((await make("me", heavy)).ok).toBe(false);
		expect(await db.$count(teensy)).toBe(0);
	});
	test("stops at the most pictures, and forgets those of links deleted long ago", async () => {
		const many = (count: number) =>
			createLinks(db, {
				links: Array.from({ length: count }, () => ({
					url: "https://example.com",
					card: { title: "", text: "", picture: JPEG },
				})),
				ownerId: "me",
				host,
			});
		expect((await many(MAX_PICTURES)).ok).toBe(true);
		expect((await many(1)).ok).toBe(false);
		await db
			.update(teensy)
			.set({ deletedAt: new Date(Date.now() - 48 * HOUR) });
		expect((await many(1)).ok).toBe(true);
		expect(await db.$count(picture)).toBe(1);
	});
	test("keeps, replaces and removes the picture", async () => {
		const made = await make("me");
		const link = made.ok ? made.value[0] : undefined;
		const save = async (card: Parameters<typeof updateLink>[1]["card"]) => {
			const saved = await updateLink(db, {
				id: link?.id ?? 0,
				alias: "party",
				url: "https://example.com/party",
				card,
				ownerId: "me",
				host,
			});
			return saved.ok ? saved.value.card : undefined;
		};
		const first = link?.card?.picture;
		expect(await save({ title: "Party", text: "" })).toEqual({
			title: "Party",
			text: "",
			picture: first ?? "",
		});
		const second = await save({ title: "", text: "", picture: JPEG });
		expect(second?.picture).not.toBe(first);
		expect(await db.$count(picture)).toBe(1);
		expect(await save(undefined)).toEqual(second);
		expect(await save(null)).toBeNull();
		expect(await db.$count(picture)).toBe(0);
	});
});
