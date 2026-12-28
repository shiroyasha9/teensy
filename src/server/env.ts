import { z } from "zod";

export const isProduction = process.env.NODE_ENV === "production";

const schema = z.object({
	DATABASE_URL: z.url(),
	BETTER_AUTH_SECRET: z.string().min(1),
	// Every short link loads this file, so a bad value here must not stop them.
	BETTER_AUTH_URL: z
		.url()
		.catch(isProduction ? "https://teensy.tech" : "http://localhost:3000"),
	GOOGLE_ID: z.string(),
	GOOGLE_SECRET: z.string(),
});

const localDefaults = {
	DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5433/postgres",
	BETTER_AUTH_SECRET: "development-only-secret-never-used-in-production",
	GOOGLE_ID: "",
	GOOGLE_SECRET: "",
};

export const env = schema.parse({
	...(isProduction ? {} : localDefaults),
	...process.env,
});

/** Where the short links live, such as "teensy.tech". */
export const { host } = new URL(env.BETTER_AUTH_URL);

const databaseHost = new URL(env.DATABASE_URL).hostname;
if (!(isProduction || ["127.0.0.1", "localhost"].includes(databaseHost))) {
	throw new Error(
		`DATABASE_URL points at ${databaseHost}. Development only runs on a local database: start one with "bun run db:dev" and take DATABASE_URL out of .env.`,
	);
}
