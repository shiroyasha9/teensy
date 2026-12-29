import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/client";
import { toast } from "@/ui/toast";
import { changePassword, removeAccount } from "./functions";
import { FAILED, homeQuery } from "./use-links";

const auth = createAuthClient();

type Refusal = { code?: string; message?: string; status?: number };

/** What to say about a refusal. Some are the library's, in its own words. */
function whyNot({ code, message, status }: Refusal) {
	if (code === "TOO_MANY_TRIES" || code === "BAD_USERNAME") {
		return message ?? FAILED.message;
	}
	if (code?.startsWith("USERNAME_IS_ALREADY_TAKEN")) {
		return "That username is taken. Try another one";
	}
	if (code === "NOT_FRESH") {
		return "Enter your password first";
	}
	if (status === 429) {
		return "Too many tries. Wait a moment and try again";
	}
	// Also for a name that no account can have.
	return status === 401 || status === 400 || status === 422
		? "Wrong username or password"
		: FAILED.message;
}

/** Sends a form of the sign-in. Answers what is wrong, or "" when it worked. */
const post = async (path: string, body: object) => {
	const answer = await auth
		.$fetch<unknown>(path, { method: "POST", body })
		.catch(() => null);
	if (!answer) {
		return FAILED.message;
	}
	return answer.error ? whyNot(answer.error as Refusal) : "";
};

export type Entry = { username: string; password: string };

export function useSession(sample: boolean) {
	const client = useQueryClient();
	const navigate = useNavigate();
	const refresh = () => client.invalidateQueries(homeQuery);
	/** Most pages of an account say nothing to someone who has just left it. */
	const leave = async () => {
		await navigate({ to: "/", replace: true });
		await refresh();
	};
	return {
		withGoogle: async () => {
			if (sample) {
				const problem = await post("/sign-in/sample", {});
				if (problem) {
					toast("The sample sign-in did not work. Try again");
					return;
				}
				await refresh();
				toast("Signed in as the sample person");
				return;
			}
			const { pathname, search } = location;
			const answer = await auth.signIn
				.social({
					provider: "google",
					callbackURL: /^\/(login|signup)/.test(pathname)
						? "/"
						: `${pathname}${search}`,
					errorCallbackURL: `${pathname}${search}`,
				})
				.catch(() => null);
			if (!answer || answer.error) {
				toast("Google sign-in did not start. Try again");
			}
		},
		/** These two answer what is wrong, or "" when it worked. */
		signIn: async ({ username, password }: Entry) => {
			if (username.includes("@")) {
				return "Use your username here, not your email address";
			}
			const problem = await post("/sign-in/username", { username, password });
			if (!problem) {
				await refresh();
				toast("Signed in");
			}
			return problem;
		},
		signUp: async ({ username, password }: Entry) => {
			const problem = await post("/sign-up/email", {
				name: username,
				username,
				password,
				email: "",
			});
			if (!problem) {
				await refresh();
				toast(`Welcome, ${username}`);
			}
			return problem;
		},
		/** With the username and password of someone who signed in a while ago. Answers what is wrong, or "". */
		connectGoogle: async (entry?: Entry) => {
			if (sample) {
				return "Connecting Google only works on teensy.tech";
			}
			const problem = entry && (await post("/sign-in/username", entry));
			if (problem) {
				return problem;
			}
			const answer = await auth
				.linkSocial({
					provider: "google",
					callbackURL: "/account",
					errorCallbackURL: "/account",
				})
				.catch(() => null);
			if (!answer) {
				return FAILED.message;
			}
			return answer.error ? whyNot(answer.error) : "";
		},
		/** Answers what is wrong, or "" when it worked. */
		savePassword: async (input: {
			username?: string;
			current?: string;
			password: string;
		}) => {
			const result = await changePassword({ data: input }).catch(() => FAILED);
			// Also after a refusal: it may be about something that changed since.
			await refresh();
			if (!result.ok) {
				return result.message;
			}
			toast("Saved your password");
			return "";
		},
		signOut: async () => {
			const answer = await auth.signOut().catch(() => null);
			if (!answer || answer.error) {
				toast("You are still signed in. Try again");
				return;
			}
			await leave();
			toast("Signed out");
		},
		deleteAccount: async () => {
			try {
				await removeAccount();
			} catch {
				toast("Your account was not deleted. Try again");
				return;
			}
			// Only clears the cookie: the session went with the account.
			await auth.signOut().catch(() => null);
			await leave();
			toast("Your account and links are deleted");
		},
	};
}

export type Session = ReturnType<typeof useSession>;
