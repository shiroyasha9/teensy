// The live database. `.claude/settings.json` makes an agent ask before it uses this file.
import { defineConfig } from "drizzle-kit";
import config from "./drizzle.config";

export default defineConfig({
	...config,
	dialect: "postgresql",
	dbCredentials: { url: process.env.LIVE_DATABASE_URL ?? "" },
});
