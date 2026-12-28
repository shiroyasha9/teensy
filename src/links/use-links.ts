import {
	queryOptions,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/ui/toast";
import { pathOf, plural, site } from "./format";
import {
	create,
	getHome,
	type Link,
	type LinkChange,
	type NewLink,
	remove,
	restore,
	unlock,
	update,
} from "./functions";
import { safeDestination } from "./rules";

export type { Link, LinkChange, User } from "./functions";
export { unlock };

export const homeQuery = queryOptions({
	queryKey: ["home"],
	queryFn: () => getHome(),
});

const FAILED = "Teensy could not be reached. Try again";

/** Copies text that may still be on its way. Safari only allows that when the copy starts inside the click. */
async function copyText(text: string | Promise<string>) {
	try {
		const blob = Promise.resolve(text).then(
			(t) => new Blob([t], { type: "text/plain" }),
		);
		await navigator.clipboard.write([
			new ClipboardItem({ "text/plain": blob }),
		]);
		return true;
	} catch {
		return false;
	}
}

export function useLinks() {
	const client = useQueryClient();
	const { data: home } = useSuspenseQuery(homeQuery);
	// Links made without an account belong to nobody, so only this tab knows them.
	const [guestLinks, setGuestLinks] = useState<Link[]>([]);
	const { user, host } = home;
	const links = user ? home.links : guestLinks;

	const send = (drafts: NewLink[]) =>
		create({ data: { links: drafts, signedIn: !!user } }).catch(() => null);
	const setLinks = (change: (links: Link[]) => Link[]) => {
		if (user) {
			client.setQueryData(homeQuery.queryKey, (old) =>
				old ? { ...old, links: change(old.links) } : old,
			);
		} else {
			setGuestLinks(change);
		}
	};
	const refresh = () => client.invalidateQueries(homeQuery);
	const short = (alias: string) => `${host}/${alias}`;
	const address = (alias: string) =>
		`${location.protocol}//${host}${pathOf(alias)}`;

	return {
		...home,
		links,
		short,
		open(link: Link) {
			// Your own locked link needs no password: you made it.
			const straight = link.locked ? safeDestination(link.url) : null;
			window.open(straight ?? address(link.alias), "_blank", "noopener");
			if (!straight) {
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
			toast(`Opened ${site(link.url)} in a new tab`);
		},
		async copy(alias: string, quiet = false) {
			const copied = await copyText(address(alias));
			if (!(copied && quiet)) {
				toast(
					copied ? `Copied ${short(alias)}` : "Your browser blocked the copy",
				);
			}
			return copied;
		},
		async create(draft: NewLink & { alias: string }) {
			const made = send([draft]);
			const copied = copyText(
				made.then((result) =>
					result?.ok ? address(draft.alias) : Promise.reject(),
				),
			);
			const result = await made;
			if (!result?.ok) {
				return result ?? { ok: false as const, message: FAILED };
			}
			const [link] = result.value;
			setLinks((all) => [...result.value, ...all]);
			toast(
				(await copied)
					? `Created and copied ${short(draft.alias)}`
					: `Created ${short(draft.alias)}`,
			);
			return { ok: true as const, link };
		},
		async createMany(urls: string[]) {
			const result = await send(urls.map((url) => ({ url })));
			if (!result?.ok) {
				toast(result?.message ?? FAILED);
				return false;
			}
			const made = new Set(result.value.map((l) => l.id));
			setLinks((all) => [...result.value, ...all]);
			toast(
				`Created ${plural(made.size, "link")}`,
				user
					? () => {
							setLinks((all) => all.filter((l) => !made.has(l.id)));
							remove({ data: [...made] }).catch(refresh);
						}
					: undefined,
			);
			return true;
		},
		async update(link: Link, change: Omit<LinkChange, "id">) {
			const result = await update({ data: { id: link.id, ...change } }).catch(
				() => null,
			);
			if (!result?.ok) {
				return result ?? { ok: false as const, message: FAILED };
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
		remove(link: Link) {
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
				} else {
					toast(back?.message ?? FAILED);
				}
			});
		},
	};
}

export type Links = ReturnType<typeof useLinks>;
