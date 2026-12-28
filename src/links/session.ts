import { useQueryClient } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/client";
import { toast } from "@/ui/toast";
import { removeAccount } from "./functions";
import { homeQuery } from "./use-links";

const auth = createAuthClient();

export function useSession(google: boolean) {
	const client = useQueryClient();
	const refresh = () => client.invalidateQueries(homeQuery);
	return {
		signIn: async () => {
			if (import.meta.env.DEV && !google) {
				await auth.signIn.email({
					email: "asha@example.com",
					password: "teensy-sample",
				});
				await refresh();
				toast("Signed in as the sample person");
				return;
			}
			const answer = await auth.signIn
				.social({
					provider: "google",
					callbackURL: "/",
					errorCallbackURL: "/",
				})
				.catch(() => null);
			if (!answer || answer.error) {
				toast("Google sign-in did not start. Try again");
			}
		},
		signOut: async () => {
			const answer = await auth.signOut().catch(() => null);
			if (!answer || answer.error) {
				toast("You are still signed in. Try again");
				return;
			}
			await refresh();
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
			await refresh();
			toast("Your account and links are deleted");
		},
	};
}
