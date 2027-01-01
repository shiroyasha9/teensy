import { describe, expect, test } from "bun:test";
import {
	aliasProblem,
	newAlias,
	readInput,
	withTag,
	safeDestination,
	urlProblem,
	withQuery,
} from "./rules";

describe("safeDestination", () => {
	test("never opens script, file or extension addresses from old rows", () => {
		for (const url of [
			"javascript:alert(1)",
			"JavaScript:alert(1)",
			"data:text/html,x",
			"file:///etc/passwd",
			"chrome-extension://abc",
		]) {
			expect(safeDestination(url)).toBeNull();
		}
	});
	test("keeps web, email and phone links as they are", () => {
		for (const url of [
			"https://a.com/x?y=1#z",
			"mailto:a@b.com",
			"tel:+911234",
		]) {
			expect(safeDestination(url)).toBe(url);
		}
	});
	test("opens an old link that was saved with a space in front", () => {
		expect(safeDestination("  https://a.com/x")).toBe("https://a.com/x");
	});
	test("adds https to an old link without a protocol", () => {
		expect(safeDestination("example.com/a")).toBe("https://example.com/a");
	});
});

describe("withQuery", () => {
	test("joins with & when the destination already has a query", () => {
		expect(withQuery("https://a.com/?x=1", "?y=2")).toBe(
			"https://a.com/?x=1&y=2",
		);
	});
	test("puts the query before the fragment", () => {
		expect(withQuery("https://a.com/p#top", "?y=2")).toBe(
			"https://a.com/p?y=2#top",
		);
	});
	test("leaves the destination alone when there is nothing to add", () => {
		expect(withQuery("https://a.com/?q=a%20b", "")).toBe(
			"https://a.com/?q=a%20b",
		);
		expect(withQuery("tel:+911234", "?y=2")).toBe("tel:+911234");
	});
});

describe("new links", () => {
	test("refuses reserved names and odd characters, keeps capitals", () => {
		expect(aliasProblem("api")).not.toBe("");
		expect(aliasProblem("a/b")).not.toBe("");
		expect(aliasProblem("")).not.toBe("");
		expect(aliasProblem("MyLink")).toBe("");
		expect(aliasProblem("apikeys")).toBe("");
	});
	test("refuses a link back to Teensy itself, with or without www", () => {
		expect(urlProblem("https://www.teensy.tech/x", "teensy.tech")).not.toBe("");
		expect(urlProblem("https://kotoba.teensy.tech/", "teensy.tech")).toBe("");
	});
	test("generated names pass the rules", () => {
		for (let i = 0; i < 200; i++) {
			expect(aliasProblem(newAlias())).toBe("");
		}
	});
});

describe("withTag", () => {
	test("changes only the tag, and leaves an odd query as it is", () => {
		const url = "https://a.com/p?file=a/b:c&flag&x=1,2&q=a%20b#top";
		const tagged =
			"https://a.com/p?file=a/b:c&flag&x=1,2&q=a%20b&utm_source=my%20app#top";
		expect(withTag(url, "utm_source", "my app")).toBe(tagged);
		expect(withTag(tagged, "utm_source", "")).toBe(url);
		expect(withTag("https://a.com/", "utm_medium", "x")).toBe(
			"https://a.com/?utm_medium=x",
		);
	});
});

describe("readInput", () => {
	test("tells links, names, numbers and words apart", () => {
		expect(readInput("vscode.dev")).toEqual({
			kind: "url",
			url: "https://vscode.dev",
		});
		expect(readInput("docs https://a.com/b")).toEqual({
			kind: "url",
			url: "https://a.com/b",
			alias: "docs",
		});
		expect(readInput("a.com b.com").kind).toBe("many");
		expect(readInput("98765 43210")).toEqual({
			kind: "phone",
			url: "https://wa.me/919876543210",
			number: "+919876543210",
			guessed: true,
		});
		expect(readInput("+1 415 555 0123")).toMatchObject({
			number: "+14155550123",
			guessed: false,
		});
		const message =
			"see *https://a.com/b*, (https://e.org/Goa_(state)) and “https://c.com/d”. Thanks";
		expect(readInput(message)).toEqual({
			kind: "many",
			urls: ["https://a.com/b", "https://e.org/Goa_(state)", "https://c.com/d"],
		});
		expect(readInput("https://a.com/b, https://c.com/d")).toEqual({
			kind: "many",
			urls: ["https://a.com/b", "https://c.com/d"],
		});
		expect(readInput("the menu: https://a.com/b").kind).toBe("url");
		expect(readInput("sign out")).toEqual({ kind: "words", text: "sign out" });
		expect(readInput("javascript:alert(1)").kind).toBe("refused");
	});
});
