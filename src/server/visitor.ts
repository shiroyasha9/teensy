import { createHash } from "node:crypto";
import { env } from "./env";

/** A stable, unreadable stand-in for the visitor's IP address. Vercel sets x-real-ip itself, so it can't be faked. */
export const visitorKey = (headers: Headers) =>
	createHash("sha256")
		.update(`${env.BETTER_AUTH_SECRET}:${headers.get("x-real-ip") ?? "local"}`)
		.digest("base64url")
		.slice(0, 22);
