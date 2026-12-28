import { defineConfig } from "drizzle-kit";

export default defineConfig({
	schema: ["./src/server/db/schema.ts", "./src/server/db/auth-schema.ts"],
	out: "./drizzle",
	dialect: "postgresql",
	strict: true,
	verbose: true,
	dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
