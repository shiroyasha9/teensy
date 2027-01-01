import { z } from "zod";

export const isProduction = process.env.NODE_ENV === "production";
/** A Vercel deployment of a branch. It runs on its own database, never on the live one. */
export const isPreview = process.env.VERCEL_ENV === "preview";
/** The database holds only sample links, and anyone may sign in as the sample person. */
export const hasSamples = isPreview || !isProduction;
/** Usernames and passwords make extra accounts for testing. On the live site people only use Google. */
export const hasUsernames = hasSamples;

const LOCAL_DATABASE = "postgresql://postgres:postgres@127.0.0.1:5433/postgres";

const schema = z.object({
	DATABASE_URL: z.url(),
	BETTER_AUTH_SECRET: z.string().min(1),
	// Every short link loads this file, so a bad value here must not stop them.
	BETTER_AUTH_URL: z
		.url()
		.catch(isProduction ? "https://teensy.tech" : "http://localhost:3000"),
	GOOGLE_ID: z.string(),
	GOOGLE_SECRET: z.string(),
	/** Lets Teensy connect the domains that people add. Without it nobody can add one. */
	VERCEL_DOMAINS_TOKEN: z.string().optional(),
});

const sampleKeys = {
	BETTER_AUTH_SECRET: "development-only-secret-never-used-in-production",
	GOOGLE_ID: "",
	GOOGLE_SECRET: "",
};

function read() {
	if (isPreview) {
		return {
			...sampleKeys,
			DATABASE_URL: previewDatabase(),
			BETTER_AUTH_URL: `https://${process.env.VERCEL_BRANCH_URL}`,
		};
	}
	return isProduction
		? process.env
		: { ...sampleKeys, DATABASE_URL: LOCAL_DATABASE, ...process.env };
}

function previewDatabase() {
	const { PREVIEW_DATABASE_URL } = process.env;
	if (!PREVIEW_DATABASE_URL) {
		throw new Error("A preview needs its own PREVIEW_DATABASE_URL");
	}
	const url = new URL(PREVIEW_DATABASE_URL);
	// Postgres.js sends options it does not know to the server, which refuses this one.
	url.searchParams.delete("channel_binding");
	return url.href;
}

export const env = schema.parse(read());

/** Where the short links live, such as "teensy.tech". */
export const { host } = new URL(env.BETTER_AUTH_URL);

const databaseHost = new URL(env.DATABASE_URL).hostname;
if (!(
	isProduction ||
	isPreview ||
	["127.0.0.1", "localhost"].includes(databaseHost)
)) {
	throw new Error(
		`DATABASE_URL points at ${databaseHost}. Development only runs on a local database: start one with "bun run db:dev" and take DATABASE_URL out of .env. The commands that end in ":live" read LIVE_DATABASE_URL.`,
	);
}
