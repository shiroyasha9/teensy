import { isNull } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";
import { users } from "./auth-schema";

const date = () => timestamp({ mode: "date", withTimezone: true });

export const teensy = pgTable(
	"Teensy",
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 808 }),
		url: varchar({ length: 2000 }).notNull(),
		slug: text().notNull(),
		createdAt: date().defaultNow().notNull(),
		updatedAt: date()
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
		ownerId: text(),
		// Plain text from the old app, until it is next used or changed. Then `passwordHash` counts and this is noise.
		password: text(),
		passwordHash: text(),
		expiresAt: date(),
		deletedAt: date(),
	},
	(t) => [
		uniqueIndex("Teensy_slug_live_key").on(t.slug).where(isNull(t.deletedAt)),
		index("Teensy_slug_idx").on(t.slug),
		index("Teensy_ownerId_idx").on(t.ownerId),
	],
);

export const visit = pgTable(
	"Visit",
	{
		id: text()
			.primaryKey()
			.notNull()
			.$defaultFn(() => nanoid()),
		createdAt: date().defaultNow().notNull(),
		teensyId: integer()
			.notNull()
			.references(() => teensy.id, {
				onDelete: "cascade",
				onUpdate: "cascade",
			}),
		bot: boolean().default(false).notNull(),
	},
	(t) => [index("Visit_teensyId_createdAt_idx").on(t.teensyId, t.createdAt)],
);

export const rateLimit = pgTable("RateLimit", {
	key: text().primaryKey(),
	count: integer().notNull(),
	resetAt: date().notNull(),
});

// Written by the old app when a link expired. Read only: these names still show the "expired" page.
export const expiredTeensy = pgTable(
	"ExpiredTeensy",
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 21 }),
		url: varchar({ length: 2000 }).notNull(),
		slug: text().notNull(),
		createdAt: date().defaultNow().notNull(),
		password: text(),
		ownerId: text().references(() => users.id, {
			onDelete: "set null",
			onUpdate: "cascade",
		}),
		visitCount: integer().default(0).notNull(),
	},
	(t) => [index("ExpiredTeensy_slug_idx").on(t.slug)],
);

// Not used any more. They stay here so that a generated migration does not drop them.
export const globalVisits = pgTable("GlobalVisits", {
	id: text().primaryKey().notNull(),
	createdAt: date().defaultNow().notNull(),
});
export const aalLevel = pgEnum("aal_level", ["aal3", "aal2", "aal1"]);
export const action = pgEnum("action", [
	"ERROR",
	"TRUNCATE",
	"DELETE",
	"UPDATE",
	"INSERT",
]);
export const codeChallengeMethod = pgEnum("code_challenge_method", [
	"plain",
	"s256",
]);
export const equalityOp = pgEnum("equality_op", [
	"in",
	"gte",
	"gt",
	"lte",
	"lt",
	"neq",
	"eq",
]);
export const factorStatus = pgEnum("factor_status", ["verified", "unverified"]);
export const factorType = pgEnum("factor_type", ["webauthn", "totp"]);
export const keyStatus = pgEnum("key_status", [
	"expired",
	"invalid",
	"valid",
	"default",
]);
export const keyType = pgEnum("key_type", [
	"stream_xchacha20",
	"secretstream",
	"secretbox",
	"kdf",
	"generichash",
	"shorthash",
	"auth",
	"hmacsha256",
	"hmacsha512",
	"aead-det",
	"aead-ietf",
]);
