import { createFileRoute, redirect } from "@tanstack/react-router";

const text = (value: unknown) =>
	// The router reads ?new=123 and ?new=true as a number and a boolean.
	["string", "number", "boolean"].includes(typeof value)
		? String(value)
		: undefined;

type Search = { new?: string; error?: string; phoneNumber?: string };

export const Route = createFileRoute("/_window/")({
	validateSearch: (search: Record<string, unknown>): Search => ({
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
	// The window shows everything there is at this address.
	component: () => null,
});
