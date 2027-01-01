import { expect, test } from "bun:test";
import { linkAt } from "./format";
import type { Link } from "./functions";

const links = [
	{ id: 1, alias: "goa", domain: null },
	{ id: 2, alias: "goa", domain: "go.asha.dev" },
	{ id: 3, alias: "a b?", domain: null },
	{ id: 4, alias: "c++", domain: null },
] as Link[];

test("finds the link that a pasted address opens", () => {
	const at = (url: string) => linkAt(url, links, "teensy.tech")?.id;
	expect(at("https://teensy.tech/goa")).toBe(1);
	expect(at("http://www.teensy.tech/goa?from=chat")).toBe(1);
	expect(at("https://teensy.tech/goa/")).toBe(1);
	expect(at("https://go.asha.dev/goa")).toBe(2);
	expect(at("https://teensy.tech/a%20b%3F")).toBe(3);
	expect(at("https://teensy.tech/c++")).toBe(4);
	// Names are case-sensitive, and another site can use the same one.
	expect(at("https://teensy.tech/Goa")).toBeUndefined();
	expect(at("https://example.com/goa")).toBeUndefined();
});
