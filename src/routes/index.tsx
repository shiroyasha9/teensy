import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { announceRelease } from "@/blog/latest";
import { homeQuery } from "@/links/use-links";
import { toast } from "@/ui/toast";
import { Window } from "@/window/window";

const text = (value: unknown) =>
	// The router reads ?new=123 and ?new=true as a number and a boolean.
	["string", "number", "boolean"].includes(typeof value)
		? String(value)
		: undefined;

export const Route = createFileRoute("/")({
	validateSearch: (search: Record<string, unknown>) => ({
		/** The name for a new link, from the page of a link that does not exist. */
		new: text(search.new),
		/** Set by the sign-in when Google or the person said no. */
		error: text(search.error),
		phoneNumber: text(search.phoneNumber),
	}),
	beforeLoad: ({ search }) => {
		const phone = search.phoneNumber?.replace(/\D/g, "");
		if (phone) {
			throw redirect({ href: `https://wa.me/${phone}` });
		}
	},
	loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
	component: Home,
});

function Home() {
	const { data } = useSuspenseQuery(homeQuery);
	const { new: claim, error } = Route.useSearch();
	useEffect(() => {
		if (error) {
			toast("You are not signed in. Google sign-in was stopped");
		}
		if (error || claim) {
			history.replaceState(history.state, "", "/");
		}
	}, [error, claim]);
	useEffect(() => announceRelease(), []);
	return <Window key={data.user?.email ?? ""} claim={claim} />;
}
