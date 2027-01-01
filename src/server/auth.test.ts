import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	spyOn,
	test,
} from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { authFor } from "./auth";
import { type Db, schema } from "./db";
import { accounts, sessions, users } from "./db/auth-schema";
import { rateLimit } from "./db/schema";
import { savePassword, waysIn } from "./ways-in";

const SITE = "http://localhost:3000";
const PASSWORD = "correct horse";

let client: PGlite;
let db: Db;
let auth: ReturnType<typeof authFor>;
beforeAll(async () => {
	client = await PGlite.create();
	const local = drizzle(client, { schema, casing: "camelCase" });
	await migrate(local, { migrationsFolder: "drizzle" });
	db = local as unknown as Db;
	auth = authFor(db, {
		google: { clientId: "id", clientSecret: "secret" },
		sample: false,
		usernames: true,
	});
});
afterAll(() => client.close());
beforeEach(async () => {
	await db.delete(users);
	await db.delete(rateLimit);
});

const cookiesOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; ");

async function send(
	path: string,
	{
		body,
		cookie = "",
		ip = "1.1.1.1",
	}: {
		body?: object;
		cookie?: string;
		ip?: string;
	} = {},
) {
	const response = await auth.handler(
		new Request(`${SITE}/api/auth${path}`, {
			method: body ? "POST" : "GET",
			headers: {
				origin: SITE,
				cookie,
				"x-real-ip": ip,
				"content-type": "application/json",
			},
			body: body && JSON.stringify(body),
		}),
	);
	return { response, cookie: cookiesOf(response), status: response.status };
}

test("lets nobody in with a username where only Google is on", async () => {
	await signUp("asha");
	const both = auth;
	auth = authFor(db, { google: null, sample: false, usernames: false });
	try {
		expect((await signUp("ravi")).status).toBe(404);
		expect((await signIn("asha")).status).toBe(404);
	} finally {
		auth = both;
	}
	expect(await db.$count(users)).toBe(1);
});

const signUp = (username: string, more: object = {}, ip?: string) =>
	send("/sign-up/email", {
		body: { name: username, username, password: PASSWORD, email: "", ...more },
		ip,
	});
const signIn = (username: string, password = PASSWORD, ip?: string) =>
	send("/sign-in/username", { body: { username, password }, ip });
const sessionOf = async (cookie: string) => {
	const session = await auth.api.getSession({
		headers: new Headers({ cookie }),
	});
	if (!session) {
		throw new Error("not signed in");
	}
	return session;
};

/** What Google answers when it is asked who the person is. */
let restore = () => undefined as void;
afterEach(() => restore());
function googleSays(person: { sub: string; email: string }) {
	const part = (data: object) =>
		Buffer.from(JSON.stringify(data)).toString("base64url");
	const idToken = `${part({ alg: "RS256" })}.${part({
		...person,
		email_verified: true,
		name: "From Google",
		aud: "id",
		iss: "https://accounts.google.com",
		exp: Date.now() / 1000 + 600,
	})}.x`;
	const spy = spyOn(globalThis, "fetch").mockImplementation((() =>
		Promise.resolve(
			Response.json({
				access_token: "a",
				id_token: idToken,
				token_type: "Bearer",
			}),
		)) as unknown as typeof fetch);
	restore = () => spy.mockRestore();
}

/** Goes to Google and back. Returns where the person ends up. */
async function throughGoogle(path: string, cookie = "") {
	const start = await send(path, {
		body: {
			provider: "google",
			callbackURL: "/account",
			errorCallbackURL: "/account",
		},
		cookie,
	});
	const { url } = (await start.response.json()) as { url: string };
	const state = new URL(url).searchParams.get("state");
	const back = await send(`/callback/google?code=c&state=${state}`, {
		cookie: [cookie, start.cookie].filter(Boolean).join("; "),
	});
	return { to: back.response.headers.get("location"), cookie: back.cookie };
}

describe("username and password", () => {
	test("makes an account and signs in, however the name is written", async () => {
		const made = await signUp("Asha.Rao");
		expect(made.status).toBe(200);
		const { user } = await sessionOf(made.cookie);
		expect(user).toMatchObject({ name: "Asha.Rao", username: "asha.rao" });
		expect((await signIn("ASHA.rao")).status).toBe(200);
		expect((await signIn("asha.rao", "wrong password")).status).toBe(401);
		expect((await signUp("asha.RAO")).status).toBe(400);
	});

	test("never keeps an address or picture that someone sends along", async () => {
		await signUp("mallory", {
			email: "victim@gmail.com",
			image: "https://evil.example/x.png",
			emailVerified: true,
		});
		const [row] = await db.select().from(users);
		expect(row?.email).toEndWith("@username.invalid");
		expect(row?.emailVerified).toBe(false);
		expect(row?.image).toBeFalsy();
	});

	test("refuses names and passwords that break the rules", async () => {
		for (const name of ["ab", "a".repeat(31), "with space", "a@b.com"]) {
			expect((await signUp(name)).status).toBe(400);
		}
		expect((await signUp("asha", { password: "short" })).status).toBe(400);
		expect(await db.$count(users)).toBe(0);
	});

	test("stops guessing for one visitor, and not for the others", async () => {
		await signUp("asha");
		for (let i = 0; i < 10; i++) {
			expect((await signIn("asha", `guess number ${i}`)).status).toBe(401);
		}
		expect((await signIn("asha")).status).toBe(429);
		expect((await signIn("asha", PASSWORD, "2.2.2.2")).status).toBe(200);
	});

	test("a right password gives the tries back", async () => {
		await signUp("asha");
		for (let i = 0; i < 12; i++) {
			await signIn("asha", "wrong password");
			expect((await signIn("asha")).status).toBe(200);
		}
	});

	test("stops one visitor from making many accounts", async () => {
		for (let i = 0; i < 10; i++) {
			expect((await signUp(`person${i}`)).status).toBe(200);
		}
		expect((await signUp("person10")).status).toBe(429);
	});

	test("a taken name does not count as one of the new accounts", async () => {
		await signUp("asha", {}, "9.9.9.9");
		for (let i = 0; i < 12; i++) {
			expect((await signUp("asha")).status).toBe(400);
		}
		expect((await signUp("ravi")).status).toBe(200);
	});

	test("has no other way to guess a password or a name", async () => {
		const { cookie } = await signUp("asha");
		for (const path of [
			"/is-username-available",
			"/sign-in/email",
			"/verify-password",
			"/change-password",
			"/update-user",
			"/unlink-account",
		]) {
			const { status } = await send(path, { body: {}, cookie });
			expect(status).toBe(404);
		}
	});

	test("has no sample sign-in on the live app", async () => {
		expect((await send("/sign-in/sample", { body: {} })).status).toBe(404);
	});
});

describe("Google and a password together", () => {
	test("someone with a username connects Google, then signs in with either", async () => {
		googleSays({ sub: "g1", email: "asha@gmail.com" });
		const made = await signUp("asha");
		const { user } = await sessionOf(made.cookie);
		expect(await waysIn(db, user.id)).toEqual({
			google: false,
			password: true,
		});
		expect((await throughGoogle("/link-social", made.cookie)).to).toBe(
			"/account",
		);
		expect(await waysIn(db, user.id)).toEqual({ google: true, password: true });
		const again = await throughGoogle("/sign-in/social");
		expect((await sessionOf(again.cookie)).user.id).toBe(user.id);
		expect((await signIn("asha")).status).toBe(200);
		expect(await db.$count(users)).toBe(1);
	});

	test("someone with Google adds a username and password", async () => {
		googleSays({ sub: "g1", email: "asha@gmail.com" });
		const session = await sessionOf(
			(await throughGoogle("/sign-in/social")).cookie,
		);
		expect((await signIn("asha")).status).toBe(401);
		const saved = await savePassword(db, auth, session, {
			username: "Asha",
			password: PASSWORD,
		});
		expect(saved.ok).toBe(true);
		const { cookie } = await signIn("asha");
		expect((await sessionOf(cookie)).user.id).toBe(session.user.id);
	});

	test("a Google account that has its own Teensy account is not taken over", async () => {
		googleSays({ sub: "g1", email: "asha@gmail.com" });
		await throughGoogle("/sign-in/social");
		const other = await signUp("ravi");
		const { to } = await throughGoogle("/link-social", other.cookie);
		expect(to).toContain("error=account_already_linked_to_different_user");
		const { user } = await sessionOf(other.cookie);
		expect((await waysIn(db, user.id)).google).toBe(false);
	});

	test("connecting needs a session", async () => {
		const { status } = await send("/link-social", {
			body: { provider: "google" },
		});
		expect(status).toBe(401);
	});
});

async function age(cookie: string, minutes: number) {
	const { session } = await sessionOf(cookie);
	await db
		.update(sessions)
		.set({ createdAt: new Date(Date.now() - minutes * 60_000) })
		.where(eq(sessions.id, session.id));
	return sessionOf(cookie);
}

describe("an old session, such as on a computer someone left open", () => {
	const connect = (cookie: string) =>
		send("/link-social", { body: { provider: "google" }, cookie });

	test("can't connect another person's Google account", async () => {
		const { cookie } = await signUp("asha");
		await age(cookie, 60);
		expect((await connect(cookie)).status).toBe(403);
	});

	test("can't add a password to a Google account", async () => {
		googleSays({ sub: "g1", email: "asha@gmail.com" });
		const { cookie } = await throughGoogle("/sign-in/social");
		const saved = await savePassword(db, auth, await age(cookie, 60), {
			username: "asha",
			password: PASSWORD,
		});
		expect(saved.ok).toBe(false);
		expect((await signIn("asha")).status).toBe(401);
	});

	test("a second Google account is refused, also right after signing in", async () => {
		googleSays({ sub: "g1", email: "asha@gmail.com" });
		const { cookie } = await throughGoogle("/sign-in/social");
		expect((await connect(cookie)).status).toBe(400);
	});
});

describe("changing the password", () => {
	async function person({ minutesAgo }: { minutesAgo: number }) {
		const { cookie } = await signUp("asha");
		await signIn("asha");
		return { cookie, session: await age(cookie, minutesAgo) };
	}

	test("needs the old one, unless they signed in a moment ago", async () => {
		const { session } = await person({ minutesAgo: 60 });
		const change = (current?: string) =>
			savePassword(db, auth, session, { current, password: "a new password" });
		expect((await change()).ok).toBe(false);
		expect((await change("wrong password")).ok).toBe(false);
		expect((await change(PASSWORD)).ok).toBe(true);
		expect((await signIn("asha")).status).toBe(401);
		expect((await signIn("asha", "a new password")).status).toBe(200);
	});

	test("works without the old one right after signing in", async () => {
		const { session } = await person({ minutesAgo: 1 });
		const saved = await savePassword(db, auth, session, {
			password: "a new password",
		});
		expect(saved.ok).toBe(true);
	});

	test("signs out the other devices, and not this one", async () => {
		const { session, cookie } = await person({ minutesAgo: 1 });
		expect(await db.$count(sessions)).toBe(2);
		await savePassword(db, auth, session, { password: "a new password" });
		expect(await db.$count(sessions)).toBe(1);
		expect((await sessionOf(cookie)).session.id).toBe(session.session.id);
	});

	test("limits how often the old one can be guessed", async () => {
		const { session } = await person({ minutesAgo: 60 });
		for (let i = 0; i < 10; i++) {
			await savePassword(db, auth, session, {
				current: `guess number ${i}`,
				password: "a new password",
			});
		}
		const late = await savePassword(db, auth, session, {
			current: PASSWORD,
			password: "a new password",
		});
		expect(late.ok).toBe(false);
	});

	test("refuses a username that someone else has", async () => {
		googleSays({ sub: "g1", email: "ravi@gmail.com" });
		await signUp("asha");
		const { cookie } = await throughGoogle("/sign-in/social");
		const saved = await savePassword(db, auth, await sessionOf(cookie), {
			username: "ASHA",
			password: PASSWORD,
		});
		expect(saved.ok).toBe(false);
		expect(
			await db.$count(accounts, eq(accounts.providerId, "credential")),
		).toBe(1);
	});
});
