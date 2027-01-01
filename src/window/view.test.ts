import { describe, expect, test } from "bun:test";
import type { Links } from "@/links/use-links";
import { addressOf, isAt, PRIVATE, readView, REST } from "./view";

const link = (id: string, alias: string, domain: string | null = null) => ({
	id,
	alias,
	domain,
});
const mine = {
	user: { name: "Asha" },
	canAddDomains: true,
	links: [link("1", "goa"), link("2", "goa", "go.asha.dev"), link("3", "true")],
} as unknown as Links;
const guest = { ...mine, user: null, links: [] } as unknown as Links;
const at = (pathname: string, search = {}) => ({ pathname, search });

describe("the address of a view", () => {
	test("brings back every page, filter, search and link", () => {
		for (const place of [
			at("/about"),
			at("/account"),
			at("/appearance"),
			at("/domains"),
			at("/new", { name: "goa-trip" }),
			at("/new", { card: true }),
			at("/shortcuts"),
			at("/", { q: "goa" }),
			at("/", { show: "password" }),
			at("/", { show: "expiring", q: "goa", link: "goa" }),
			at("/", { link: "go.asha.dev/goa", edit: true }),
			// The router reads this name as a boolean.
			at("/", { link: true }),
		]) {
			const address = addressOf(readView(place, mine), mine, false);
			expect(address && isAt(address, place)).toBe(true);
		}
	});

	test("tells links with the same name apart", () => {
		expect(readView(at("/", { link: "goa" }), mine).key).toBe("link:1");
		expect(readView(at("/", { link: "go.asha.dev/goa" }), mine).key).toBe(
			"link:2",
		);
	});

	test("searches for a link that is gone, without opening another one", () => {
		const gone = { link: "go.asha.dev/sale", edit: true };
		expect(readView(at("/", gone), mine)).toEqual({ ...REST, text: "sale" });
	});

	test("asks a guest to sign in, and stays where it is", () => {
		for (const place of [
			at("/account"),
			at("/", { show: "password" }),
			at("/", { link: "goa" }),
		]) {
			const view = readView(place, guest);
			expect(view.key).toBe(PRIVATE);
			expect(addressOf(view, guest, false)).toBeNull();
		}
	});

	test("shows a guest what an account adds, at the address it will have", () => {
		for (const place of [at("/domains"), at("/new", { card: true })]) {
			const view = readView(place, guest);
			expect(view).toEqual(readView(place, mine));
			const address = addressOf(view, guest, false);
			expect(address && isAt(address, place)).toBe(true);
		}
	});

	test("never holds an address that someone pasted", () => {
		for (const text of [
			"https://x.com/reset?token=abc",
			"see https://x.com/reset?token=abc now",
			"see x.com/reset?token=abc",
		]) {
			expect(addressOf({ ...REST, text }, mine, false)?.search.q).toBeFalsy();
		}
	});
});
