import { createHmac, timingSafeEqual } from "node:crypto";
import {
	deleteCookie,
	getCookie,
	setCookie,
} from "@tanstack/react-start/server";
import { env } from "@/server/env";

// Links made without an account have no owner. The browser that made them keeps
// their ids, signed, so nobody can claim a link by guessing its number.
const COOKIE = "guest-links";
const KEPT = 100;
// Short, because on a shared computer the next person sees the links, and gets them by signing in.
const DAYS = 7;

const sign = (ids: string) =>
	createHmac("sha256", env.BETTER_AUTH_SECRET)
		.update(`${COOKIE}:${ids}`)
		.digest();

export function sealIds(ids: number[]) {
	const text = ids.join(".");
	return `${text}~${sign(text).toString("base64url")}`;
}

/** Empty when the text was not written by `sealIds`. */
export function openIds(sealed = "") {
	const [text = "", signature = ""] = sealed.split("~");
	const given = Buffer.from(signature, "base64url");
	const wanted = sign(text);
	return given.length === wanted.length && timingSafeEqual(given, wanted)
		? text.split(".").map(Number)
		: [];
}

export const guestLinkIds = () => openIds(getCookie(COOKIE));

export const rememberGuestLinks = (ids: number[]) =>
	setCookie(COOKIE, sealIds([...guestLinkIds(), ...ids].slice(-KEPT)), {
		httpOnly: true,
		maxAge: DAYS * 86_400,
		path: "/",
		sameSite: "lax",
		secure: env.BETTER_AUTH_URL.startsWith("https:"),
	});

export const forgetGuestLinks = () => deleteCookie(COOKIE, { path: "/" });
