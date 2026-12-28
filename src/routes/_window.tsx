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
import { homeQuery } from "@/links/use-links";
import { toast } from "@/ui/toast";
import { Window } from "@/window/window";

/** The window stays when the address changes, and with it the links someone just made without an account. */
export const Route = createFileRoute("/_window")({
	loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
	component: Layout,
});

function Layout() {
	const { data } = useSuspenseQuery(homeQuery);
	const { new: claim, error } = useSearch({ strict: false });
	const navigate = useNavigate();
	// The address changes at once, the params only after the release has loaded.
	const notes = useLocation({
		select: ({ pathname }) =>
			pathname.match(/^\/blogs(?:\/releases\/([^/]+))?\/?$/),
	});
	useEffect(() => {
		if (error) {
			toast("Google sign-in was cancelled. You are still signed out");
		}
		if (error || claim) {
			history.replaceState(history.state, "", "/");
		}
	}, [error, claim]);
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
		<Window
			key={data.user?.email ?? ""}
			claim={claim}
			notes={notes && { version: notes[1] }}
		>
			<Outlet />
		</Window>
	);
}
