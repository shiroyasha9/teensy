import { expect, test } from "bun:test";

const live = "postgresql://a:b@live.example.com:6543/postgres";

/** The file reads the environment once, when it loads, so each case needs its own process. */
function load(vars: Record<string, string>) {
	const { stdout, stderr } = Bun.spawnSync({
		cmd: [
			process.execPath,
			"--env-file=/dev/null",
			"-e",
			`import { env, hasSamples } from "${import.meta.dir}/env.ts";
			console.info(JSON.stringify({ ...env, hasSamples }));`,
		],
		env: { PATH: process.env.PATH, DATABASE_URL: live, ...vars },
	});
	return { text: stdout.toString(), error: stderr.toString() };
}

test("a preview uses its own database and no key of the live app", () => {
	const { text } = load({
		NODE_ENV: "production",
		VERCEL_ENV: "preview",
		VERCEL_BRANCH_URL: "teensy-git-a.vercel.app",
		PREVIEW_DATABASE_URL:
			"postgresql://c:d@preview.example.com/db?sslmode=require&channel_binding=require",
		BETTER_AUTH_SECRET: "live-secret",
		GOOGLE_ID: "live-id",
		GOOGLE_SECRET: "live-google-secret",
	});
	expect(JSON.parse(text)).toEqual({
		DATABASE_URL: "postgresql://c:d@preview.example.com/db?sslmode=require",
		BETTER_AUTH_SECRET: "development-only-secret-never-used-in-production",
		BETTER_AUTH_URL: "https://teensy-git-a.vercel.app",
		GOOGLE_ID: "",
		GOOGLE_SECRET: "",
		hasSamples: true,
	});
});

test("a preview without its own database stops, and so does a computer with the live one", () => {
	const preview = load({ NODE_ENV: "production", VERCEL_ENV: "preview" });
	expect(preview.text).toBe("");
	expect(preview.error).toContain("needs its own PREVIEW_DATABASE_URL");
	const local = load({ NODE_ENV: "development" });
	expect(local.text).toBe("");
	expect(local.error).toContain("only runs on a local database");
});

test("the live app has no sample person", () => {
	const { text } = load({
		NODE_ENV: "production",
		VERCEL_ENV: "production",
		BETTER_AUTH_SECRET: "live-secret",
		GOOGLE_ID: "live-id",
		GOOGLE_SECRET: "live-google-secret",
	});
	expect(JSON.parse(text)).toMatchObject({
		DATABASE_URL: live,
		hasSamples: false,
	});
});
