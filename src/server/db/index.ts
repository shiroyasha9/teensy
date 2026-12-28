import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env, isProduction } from "../env";
// oxlint-disable-next-line import/no-namespace -- Drizzle takes the schema as one object
import * as authSchema from "./auth-schema";
// oxlint-disable-next-line import/no-namespace -- Drizzle takes the schema as one object
import * as linkSchema from "./schema";

export const schema = { ...linkSchema, ...authSchema };

/** The live app talks to Postgres, the tests to an in-memory PGlite. Both fit this type. */
export type Db = PgDatabase<
	PgQueryResultHKT,
	typeof schema,
	ExtractTablesWithRelations<typeof schema>
>;

const cache = globalThis as unknown as { sql?: postgres.Sql };

const sql =
	cache.sql ??
	postgres(env.DATABASE_URL, {
		// The pooler runs in transaction mode, which does not support prepared statements.
		prepare: false,
		// Many short-lived servers share the pooler, so an idle one gives its connections back.
		idle_timeout: 20,
		// Only for columns that hold a list, and there are none. It cost every new connection a query.
		fetch_types: false,
		// The local PGlite is one session and mixes up the queries of parallel connections.
		...(!isProduction && { max: 1 }),
	});
if (!isProduction) {
	cache.sql = sql;
}

export const db: Db = drizzle(sql, { schema, casing: "camelCase" });
