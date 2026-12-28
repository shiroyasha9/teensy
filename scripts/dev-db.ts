// Starts a local Postgres (PGlite) on 127.0.0.1:5433, applies drizzle/, and adds sample links once.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { accounts, users } from "../src/server/db/auth-schema";
import { teensy, visit } from "../src/server/db/schema";

const DAY = 864e5;
const client = await PGlite.create(process.env.DEV_DB_DIR ?? ".data");
const db = drizzle(client, { casing: "camelCase" });
await migrate(db, { migrationsFolder: "drizzle" });

if ((await db.$count(users)) === 0) {
	await seed();
}

const server = new PGLiteSocketServer({
	db: client,
	host: "127.0.0.1",
	port: Number(process.env.DEV_DB_PORT ?? 5433),
	maxConnections: 20,
});
await server.start();
console.info("Local database ready on 127.0.0.1");

process.on("SIGINT", async () => {
	await server.stop();
	await client.close();
	process.exit(0);
});

async function seed() {
	await db.insert(users).values({
		id: "sample-user",
		name: "Asha Rao",
		email: process.env.SEED_EMAIL || "asha@example.com",
		emailVerified: true,
		createdAt: new Date("2023-03-04"),
	});
	// Lets the dev server sign in as the sample person when no Google keys are set.
	await db.insert(accounts).values({
		id: "sample-account",
		accountId: "sample-user",
		providerId: "credential",
		userId: "sample-user",
		password: await hashPassword("teensy-sample"),
	});
	const samples: [
		string,
		string,
		number,
		Partial<typeof teensy.$inferInsert>?,
	][] = [
		["vscode", "https://vscode.dev/", 5.2],
		["ps", "https://github.com/pulls?q=is%3Aopen+is%3Apr", 3.4],
		["gh", "https://github.com/", 2.8],
		["meet", "https://meet.google.com/new", 1.9],
		["linear", "https://linear.app/inbox", 1.5],
		["cal", "https://calendar.google.com/calendar/u/0/r/week", 1.2],
		["notes", "https://www.notion.so/", 0.9],
		["focus", "https://www.youtube.com/results?search_query=lofi", 0.8],
		["figma", "https://www.figma.com/files/recents-and-sharing", 0.6],
		[
			"trip-goa",
			"https://www.google.com/maps/dir/Bengaluru/Goa/",
			0.5,
			{ expiresAt: new Date(Date.now() + 5 * DAY) },
		],
		["resume", "https://drive.google.com/drive/my-drive", 0.4],
		[
			"wifi",
			"https://support.google.com/android/answer/9075847?hl=en",
			0.3,
			{ passwordHash: await hashPassword("teensy") },
		],
		[
			"invoice",
			"https://docs.google.com/spreadsheets/d/1xW3/edit#gid=0",
			0.3,
			{ password: "teensy" },
		],
		["desk", "https://www.ikea.com/in/en/cat/desks-20649/?sort=PRICE", 0.25],
		["roadmap", "https://linear.app/teensy/project/roadmap", 0.3],
		["Talk", "https://www.youtube.com/watch?v=8pTEmbeENF4", 0.2],
		["talk", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", 0.1],
		["call-home", "tel:+911234567890", 0.1],
		["old-script", "javascript:alert(1)", 0],
		[
			"sale",
			"https://www.ikea.com/in/en/offers/",
			0.2,
			{ expiresAt: new Date(Date.now() - 3 * DAY) },
		],
		["qK7pd", "https://en.wikipedia.org/wiki/URL_shortening", 0],
	];
	for (const [i, [slug, url, perDay, extra]] of samples.entries()) {
		const age = 40 + i * 53;
		const [row] = await db
			.insert(teensy)
			.values({
				slug,
				url,
				ownerId: "sample-user",
				createdAt: new Date(Date.now() - age * DAY),
				...extra,
			})
			.returning({ id: teensy.id });
		const visits = Array.from(
			{ length: Math.round(perDay * Math.min(age, 200)) },
			() => ({
				teensyId: row?.id ?? 0,
				createdAt: new Date(
					Date.now() - Math.random() * Math.min(age, 200) * DAY,
				),
			}),
		);
		if (visits.length) {
			await db.insert(visit).values(visits);
		}
	}
}
