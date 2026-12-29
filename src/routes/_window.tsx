import { useSuspenseQuery } from "@tanstack/react-query";
import {
	createFileRoute,
	Outlet,
	useLocation,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { announceRelease, LATEST, releaseLink } from "@/blog/latest";
import { notesAt } from "@/blog/releases";
import { homeQuery } from "@/links/use-links";
import { toast } from "@/ui/toast";
import { IN_PLACE } from "@/window/use-address";
import { asText } from "@/window/view";
import { Window } from "@/window/window";

/** Why Google sign-in brought someone back with nothing done. */
function whyNot(error: string, connecting: boolean) {
	if (error === "account_already_linked_to_different_user") {
		return "That Google account already has its own Teensy account. Sign in with it instead";
	}
	return connecting
		? "Google was not connected"
		: "Google sign-in didn’t finish. You are still signed out";
}

type Search = { error?: string };

/** The window stays when the address changes, and with it the links someone just made without an account. */
export const Route = createFileRoute("/_window")({
	validateSearch: (search: Record<string, unknown>): Search => ({
		/** Set by the sign-in when Google or the person said no. */
		error: asText(search.error),
	}),
	loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
	component: Layout,
});

function Layout() {
	const { data } = useSuspenseQuery(homeQuery);
	const { error, full } = useSearch({ strict: false });
	const navigate = useNavigate();
	const signedIn = !!data.user;
	// The address changes at once, the params only after the release has loaded.
	const notes = useLocation({
		select: ({ pathname }) => notesAt(pathname),
	});
	const explain = useEffectEvent((why: string) => {
		toast(whyNot(why, signedIn));
		void navigate({
			to: ".",
			search: (now) => ({ ...now, error: undefined }),
			...IN_PLACE,
		});
	});
	useEffect(() => {
		if (error) {
			explain(error);
		}
	}, [error]);
	useEffect(() => {
		if (data.moved) {
			toast(
				data.moved === 1
					? "Added the link you created here to your account"
					: `Added the ${data.moved} links you created here to your account`,
			);
		}
	}, [data.moved]);
	const announce = useEffectEvent(() =>
		announceRelease(() => navigate(releaseLink(LATEST))),
	);
	useEffect(() => announce(), []);
	return (
		<Window key={data.user?.handle ?? ""} notes={notes && { ...notes, full }}>
			<Outlet />
		</Window>
	);
}
