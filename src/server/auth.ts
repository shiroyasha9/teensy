import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { db } from "./db";
import { env } from "./env";

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, {
		provider: "pg",
		camelCase: true,
		usePlural: true,
	}),
	socialProviders: env.GOOGLE_ID
		? { google: { clientId: env.GOOGLE_ID, clientSecret: env.GOOGLE_SECRET } }
		: {},
	// Only for the sample account of the local database.
	emailAndPassword: { enabled: import.meta.env.DEV, disableSignUp: true },
	advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
	plugins: [tanstackStartCookies()],
});
