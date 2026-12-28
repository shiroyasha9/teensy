import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { LOOK_COOKIE, readLook } from "./look";

export const getLook = createServerFn().handler(() =>
	readLook(getCookie(LOOK_COOKIE)),
);
