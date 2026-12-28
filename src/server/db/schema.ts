import { isNotNull, sql } from "drizzle-orm";
import {
	boolean,
	customType,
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

const bytes = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });

/** An address of someone's own, such as "go.example.com". */
export const domain = pgTable(
	"Domain",
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		name: text().notNull(),
		ownerId: text()
			.notNull()
			.references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
		createdAt: date().defaultNow().notNull(),
		/** What the owner puts in a TXT record, to show that the domain is theirs. */
		proof: text().notNull(),
		/** What the domain has to point at: an address for an A record, else a name for a CNAME. */
		target: text().notNull(),
		/** When Vercel was told to answer for it. From then on it has to be told to stop, too. */
		connectedAt: date(),
		/** Empty until its records were found. Links only open on a domain that has this. */
		verifiedAt: date(),
		/** Where the bare domain goes. */
		homeUrl: varchar({ length: 2000 }),
	},
	(t) => [
		// Anyone may claim a name. Only one person at a time has it.
		uniqueIndex("Domain_name_verified_key")
			.on(t.name)
			.where(isNotNull(t.verifiedAt)),
		uniqueIndex("Domain_ownerId_name_key").on(t.ownerId, t.name),
	],
);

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
		/** Where an expired link sends people, in place of the page that says so. */
		fallbackUrl: varchar({ length: 2000 }),
		// What chats show of the link, in place of the preview of the page it leads to.
		cardTitle: text(),
		cardText: text(),
		/** The id of its `picture`. */
		cardPicture: text(),
		/**
		 * Empty for a link on Teensy's own address. A link goes with its domain, row and all:
		 * without one it would turn up on Teensy, where its name may belong to someone else.
		 */
		domainId: integer().references(() => domain.id, { onDelete: "cascade" }),
	},
	(t) => [
		// The same name can be used once on each domain.
		uniqueIndex("Teensy_slug_home_key")
			.on(t.slug)
			.where(sql`${t.deletedAt} is null and ${t.domainId} is null`),
		uniqueIndex("Teensy_domainId_slug_key")
			.on(t.domainId, t.slug)
			.where(sql`${t.deletedAt} is null and ${t.domainId} is not null`),
		index("Teensy_slug_idx").on(t.slug),
		index("Teensy_ownerId_idx").on(t.ownerId),
	],
);

/** The picture of a card. Apart from the link, so that a redirect never reads one. */
export const picture = pgTable("Picture", {
	id: text().primaryKey(),
	teensyId: integer()
		.notNull()
		.unique()
		.references(() => teensy.id, { onDelete: "cascade", onUpdate: "cascade" }),
	/** Always a JPEG. */
	data: bytes().notNull(),
	createdAt: date().defaultNow().notNull(),
});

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
