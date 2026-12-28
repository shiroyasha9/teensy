import { defineConfig } from "drizzle-kit";
import { env } from "./src/server/env";

export default defineConfig({
	schema: ["./src/server/db/schema.ts", "./src/server/db/auth-schema.ts"],
	out: "./drizzle",
	dialect: "postgresql",
	strict: true,
	verbose: true,
	dbCredentials: { url: env.DATABASE_URL },
});
