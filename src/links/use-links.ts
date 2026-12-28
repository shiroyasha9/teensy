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

// Outside the hook, because React Compiler skips a function with an import() in it.
const loadQr = () => import("@/ui/qr");

/** Copies text that may still be on its way. Safari only allows that when the copy starts inside the click. */
async function copyText(text: string | Promise<string>) {
	try {
		const blob = Promise.resolve(text).then(
			(t) => new Blob([t], { type: "text/plain" }),
		);
		// A browser that blocks the copy never looks at the text, which may fail later.
		blob.catch(() => null);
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
				result?.ok
					? result.value.map((l) => address(l.alias)).join("\n")
					: Promise.reject(),
			),
		);
		return { result: await sent, copied };
	};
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
	/** The address to print, which is never the http of a computer in development. */
	const web = (alias: string) => `https://${host}${pathOf(alias)}`;
	const address = (alias: string) =>
		`${location.protocol}//${host}${pathOf(alias)}`;

	const copy = async (alias: string, quiet = false) => {
		const copied = await copyText(address(alias));
		if (!(copied && quiet)) {
			toast(
				copied ? `Copied ${short(alias)}` : "Your browser blocked the copy",
			);
		}
		return copied;
	};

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
		web,
		copy,
		async saveQr(alias: string) {
			const saved = await loadQr()
				.then((qr) => qr.downloadQr(web(alias), alias))
				.catch(() => false);
			toast(
				saved ? `Saved the QR code of ${alias}` : "The QR code was not saved",
			);
		},
		/** The share sheet of the phone, or a plain copy where there is none. */
		async share(alias: string) {
			if (!navigator.share) {
				await copy(alias);
				return;
			}
			// Rejects when the person closes the sheet.
			await navigator.share({ url: address(alias) }).catch(() => null);
		},
		async create(draft: NewLink & { alias: string }) {
			const { result, copied } = await sendAndCopy([draft]);
			if (!result?.ok) {
				return result ?? { ok: false as const, message: FAILED };
			}
			const [link] = result.value;
			setLinks((all) => [...result.value, ...all]);
			void copied.then((done) =>
				toast(
					done
						? `Created and copied ${short(draft.alias)}`
						: `Created ${short(draft.alias)}`,
				),
			);
			return { ok: true as const, link };
		},
		async createMany(urls: string[]) {
			const { result, copied } = await sendAndCopy(
				urls.map((url) => ({ url })),
			);
			if (!result?.ok) {
				toast(result?.message ?? FAILED);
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
