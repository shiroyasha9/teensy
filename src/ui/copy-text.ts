import { toast } from "./toast";

/** Copies text that may still be on its way. Safari only allows that when the copy starts inside the click. */
export async function copyText(text: string | Promise<string>) {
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

/** Copies and tells the person. Without `done` it only tells when it failed. */
export async function copyAndTell(text: string, done = "") {
	const copied = await copyText(text);
	const message = copied ? done : "Your browser blocked the copy";
	if (message) {
		toast(message);
	}
	return copied;
}
