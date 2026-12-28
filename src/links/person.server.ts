import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/server/auth";
import { no } from "./links.server";

export const currentUser = async () =>
	(await auth.api.getSession({ headers: getRequest().headers }))?.user;

export const SIGNED_OUT = no("You were signed out. Reload the page to sign in");
