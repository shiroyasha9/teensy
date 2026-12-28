// Starts a local Postgres (PGlite) on 127.0.0.1:5433, applies drizzle/, and adds sample links once.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { addSamples } from "./samples";

const client = await PGlite.create(process.env.DEV_DB_DIR ?? ".data");
const db = drizzle(client, { casing: "camelCase" });
await migrate(db, { migrationsFolder: "drizzle" });

await addSamples(db);

const server = new PGLiteSocketServer({
	db: client,
	host: "127.0.0.1",
	port: Number(process.env.DEV_DB_PORT ?? 5433),
	maxConnections: 20,
});
await server.start();
console.info("Local database ready on 127.0.0.1");

process.on("SIGINT", async () => {
	await server.stop();
	await client.close();
	process.exit(0);
});
