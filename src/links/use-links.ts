import {
	type QueryClient,
	queryOptions,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import { copyAndTell, copyText } from "@/ui/copy-text";
import { toast } from "@/ui/toast";
import { hasExpired, pathOf, plural, site } from "./format";
import {
	create,
	getHome,
	type Home,
	type Link,
	type LinkChange,
	type NewLink,
	remove,
	restore,
	unlock,
	update,
} from "./functions";
import { safeDestination } from "./rules";

export type { Card, Link, LinkChange, User } from "./functions";
type Place = Pick<Link, "alias" | "domain">;
export { unlock };

export const homeQuery = queryOptions({
	queryKey: ["home"],
	queryFn: () => getHome(),
});

/** Changes what this tab knows, without asking the server again. */
export const changeHome = (
	client: QueryClient,
	change: (home: Home) => Partial<Home>,
) =>
	client.setQueryData(homeQuery.queryKey, (old) =>
		old ? { ...old, ...change(old) } : old,
	);

export const FAILED = {
	ok: false,
	message: "Teensy could not be reached. Try again",
} as const;

// Outside the hook, because React Compiler skips a function with an import() in it.
const loadQr = () => import("@/ui/qr");

export function useLinks() {
	const client = useQueryClient();
	const { data: home } = useSuspenseQuery(homeQuery);
	// Links made without an account are not in `home`, so only this tab can show them.
	const [guestLinks, setGuestLinks] = useState<Link[]>([]);
	const { user, host } = home;
	const links = user ? home.links : guestLinks;

	const send = (drafts: NewLink[]) =>
		create({ data: { links: drafts, signedIn: !!user } }).catch(() => null);
	/** `copied` may take as long as the browser asks for permission. */
	const sendAndCopy = async (drafts: NewLink[]) => {
		const sent = send(drafts);
		const copied = copyText(
			sent.then((result) =>
				result?.ok ? result.value.map(address).join("\n") : Promise.reject(),
			),
		);
		return { result: await sent, copied };
	};
	const setLinks = (change: (links: Link[]) => Link[]) => {
		if (user) {
			changeHome(client, (old) => ({ links: change(old.links) }));
		} else {
			setGuestLinks(change);
		}
	};
	const refresh = () => client.invalidateQueries(homeQuery);
	const short = ({ alias, domain }: Place) => `${domain ?? host}/${alias}`;
	/** The address to print, which is never the http of a computer in development. */
	const web = ({ alias, domain }: Place) =>
		`https://${domain ?? host}${pathOf(alias)}`;
	const address = (place: Place) =>
		place.domain
			? web(place)
			: `${location.protocol}//${host}${pathOf(place.alias)}`;

	const copy = (place: Place, quiet = false) =>
		copyAndTell(address(place), quiet ? "" : `Copied ${short(place)}`);

	return {
		...home,
		links,
		short,
		open(link: Link) {
			const expired = hasExpired(link);
			const target = expired ? link.fallback : link.url;
			const url = target && safeDestination(target);
			// Your own locked link needs no password: you made it.
			const straight = link.locked && !expired ? url : null;
			window.open(straight ?? address(link), "_blank", "noopener");
			if (url && !straight) {
				setLinks((all) =>
					all.map((l) =>
						l.id === link.id
							? {
									...l,
									total: l.total + 1,
									days: l.days.with(-1, (l.days.at(-1) ?? 0) + 1),
								}
							: l,
					),
				);
			}
			toast(`Opened ${target ? site(target) : short(link)} in a new tab`);
		},
		web,
		copy,
		async saveQr(place: Place) {
			const { alias } = place;
			const saved = await loadQr()
				.then((qr) => qr.downloadQr(web(place), alias))
				.catch(() => false);
			toast(
				saved ? `Saved the QR code of ${alias}` : "The QR code was not saved",
			);
		},
		/** The share sheet of the phone, or a plain copy where there is none. */
		async share(place: Place) {
			if (!navigator.share) {
				await copy(place);
				return;
			}
			// Rejects when the person closes the sheet.
			await navigator.share({ url: address(place) }).catch(() => null);
		},
		async create(draft: NewLink & { alias: string }) {
			const { result, copied } = await sendAndCopy([draft]);
			if (!result?.ok) {
				return result ?? FAILED;
			}
			const [link] = result.value;
			setLinks((all) => [...result.value, ...all]);
			void copied.then((done) =>
				toast(
					done
						? `Created and copied ${short({ domain: null, ...draft })}`
						: `Created ${short({ domain: null, ...draft })}`,
				),
			);
			return { ok: true as const, link };
		},
		async createMany(urls: string[]) {
			const { result, copied } = await sendAndCopy(
				urls.map((url) => ({ url })),
			);
			if (!result?.ok) {
				toast(result?.message ?? FAILED.message);
				return null;
			}
			const made = new Set(result.value.map((l) => l.id));
			setLinks((all) => [...result.value, ...all]);
			void copied.then((done) =>
				toast(
					`${done ? "Created and copied" : "Created"} ${plural(made.size, "link")}`,
					user
						? () => {
								setLinks((all) => all.filter((l) => !made.has(l.id)));
								remove({ data: [...made] }).catch(refresh);
							}
						: undefined,
				),
			);
			return result.value;
		},
		async update(link: Link, change: Omit<LinkChange, "id">) {
			const result = await update({ data: { id: link.id, ...change } }).catch(
				() => null,
			);
			if (!result?.ok) {
				return result ?? FAILED;
			}
			// Counts of opens stay: the server does not send them again.
			setLinks((all) =>
				all.map((l) =>
					l.id === link.id
						? { ...result.value, total: l.total, days: l.days }
						: l,
				),
			);
			toast(`Saved ${change.alias}`);
			return result;
		},
		/** `onBack` runs once it is back in the list, because someone undid this. */
		remove(link: Link, onBack: () => void) {
			const at = links.indexOf(link);
			const putBack = () =>
				setLinks((all) =>
					all.some((l) => l.id === link.id)
						? all
						: all.toSpliced(Math.max(0, at), 0, link),
				);
			setLinks((all) => all.filter((l) => l.id !== link.id));
			const gone = remove({ data: [link.id] }).then(
				() => true,
				() => {
					putBack();
					toast(`${link.alias} was not deleted. Try again`);
					return false;
				},
			);
			toast(`Deleted ${link.alias}`, async () => {
				if (!(await gone)) {
					return;
				}
				const back = await restore({ data: link.id }).catch(() => null);
				if (back?.ok) {
					putBack();
					onBack();
				} else {
					toast(back?.message ?? FAILED.message);
				}
			});
		},
	};
}

export type Links = ReturnType<typeof useLinks>;
