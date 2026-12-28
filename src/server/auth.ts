import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { db } from "./db";
import { env, hasSamples, isPreview } from "./env";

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
	// One deployment answers to the address of its branch and to its own.
	trustedOrigins: isPreview ? [`https://${process.env.VERCEL_URL}`] : [],
	// Only for the sample person.
	emailAndPassword: { enabled: hasSamples, disableSignUp: true },
	advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
	databaseHooks: {
		session: {
			create: {
				// Better Auth would store them, and nothing here uses them.
				before: () =>
					Promise.resolve({ data: { ipAddress: null, userAgent: null } }),
			},
		},
	},
	plugins: [tanstackStartCookies()],
});
