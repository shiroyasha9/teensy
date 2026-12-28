import { hashPassword } from "better-auth/crypto";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DAY } from "../src/links/rules";
import { accounts, users } from "../src/server/db/auth-schema";
import { domain, teensy, visit } from "../src/server/db/schema";

/** Fills an empty database with a sample person and their links. */
export const addSamples = (db: PgDatabase<PgQueryResultHKT>) =>
	db.transaction(async (tx) => {
		if ((await tx.$count(users)) > 0) {
			return;
		}
		await tx.insert(users).values({
			id: "sample-user",
			name: "Asha Rao",
			email: process.env.SEED_EMAIL || "asha@example.com",
			emailVerified: true,
			createdAt: new Date("2023-03-04"),
		});
		// Signs in the sample person where there are no Google keys: locally and on previews.
		await tx.insert(accounts).values({
			id: "sample-account",
			accountId: "sample-user",
			providerId: "credential",
			userId: "sample-user",
			password: await hashPassword("teensy-sample"),
		});
		const [own] = await tx
			.insert(domain)
			.values({
				name: "go.example.com",
				ownerId: "sample-user",
				proof: "teensy=sample",
				target: "cname.vercel-dns.com",
				verifiedAt: new Date(),
			})
			.returning({ id: domain.id });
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
				{
					expiresAt: new Date(Date.now() + 5 * DAY),
					fallbackUrl: "https://www.incredibleindia.gov.in/en/goa",
				},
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
			[
				"diwali",
				"https://www.ikea.com/in/en/rooms/",
				0.4,
				{
					domainId: own?.id,
					cardTitle: "Diwali at our place",
					cardText: "Saturday from 7. Bring someone you like.",
				},
			],
		];
		const rows = await tx
			.insert(teensy)
			.values(
				samples.map(([slug, url, , extra], i) => ({
					slug,
					url,
					ownerId: "sample-user",
					createdAt: new Date(Date.now() - (40 + i * 53) * DAY),
					...extra,
				})),
			)
			.onConflictDoNothing()
			.returning({
				id: teensy.id,
				slug: teensy.slug,
				createdAt: teensy.createdAt,
			});
		const perDay = new Map(samples.map(([slug, , opens]) => [slug, opens]));
		await tx.insert(visit).values(
			rows.flatMap(({ id, slug, createdAt }) => {
				const days = Math.min((Date.now() - createdAt.getTime()) / DAY, 200);
				return Array.from(
					{ length: Math.round((perDay.get(slug) ?? 0) * days) },
					() => ({
						teensyId: id,
						createdAt: new Date(Date.now() - Math.random() * days * DAY),
					}),
				);
			}),
		);
	});
