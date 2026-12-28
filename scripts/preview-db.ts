// Vercel runs this before each build. On a preview it applies drizzle/ to the preview's own
// database and adds sample links once. Production is never migrated from here.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { addSamples } from "./samples";

const { VERCEL_ENV } = process.env;
if (VERCEL_ENV !== "preview" && VERCEL_ENV !== "production") {
	throw new Error(
		"VERCEL_ENV is missing, so a preview would run on the live database. Turn on system environment variables in the Vercel project.",
	);
}

if (VERCEL_ENV === "preview") {
	// Not at the top: outside a preview the file refuses the live address that a build has.
	const { env } = await import("../src/server/env");
	const sql = postgres(env.DATABASE_URL, { max: 1, prepare: false });
	const db = drizzle(sql, { casing: "camelCase" });
	await migrate(db, { migrationsFolder: "drizzle" });
	await addSamples(db);
	await sql.end();
	console.info("Preview database ready");
}
