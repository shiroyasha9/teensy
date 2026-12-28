import { useQueryClient } from "@tanstack/react-query";
import { changeHome, FAILED } from "@/links/use-links";
import { add, check, removeOwn, setHomeUrl } from "./functions";
import type { OwnDomain } from "./rules";

/** What someone can do with their domains. The list itself is part of `homeQuery`. */
export function useDomains() {
	const client = useQueryClient();
	const setDomains = (change: (domains: OwnDomain[]) => OwnDomain[]) =>
		changeHome(client, (old) => ({ domains: change(old.domains) }));
	const put = (next: OwnDomain) =>
		setDomains((all) =>
			all.some((d) => d.id === next.id)
				? all.map((d) => (d.id === next.id ? next : d))
				: [...all, next],
		);
	return {
		async add(typed: string) {
			const result = await add({ data: typed }).catch(() => FAILED);
			if (result.ok) {
				put(result.value);
			}
			return result;
		},
		async check(id: number) {
			const result = await check({ data: id }).catch(() => FAILED);
			if (result.ok) {
				put(result.value.domain);
			}
			return result;
		},
		async setHome(id: number, url: string | null) {
			const result = await setHomeUrl({ data: { id, url } }).catch(
				() => FAILED,
			);
			if (result.ok) {
				put(result.value);
			}
			return result;
		},
		async remove({ id, name }: OwnDomain) {
			const result = await removeOwn({ data: id }).catch(() => FAILED);
			if (result.ok) {
				changeHome(client, (old) => ({
					domains: old.domains.filter((d) => d.id !== id),
					links: old.links.filter((l) => l.domain !== name),
				}));
			}
			return result;
		},
	};
}
