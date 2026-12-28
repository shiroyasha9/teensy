import { toast } from "@/ui/toast";
import { releases } from "./releases";

export const LATEST = releases[0].version;
/** For a Link or navigate(). */
export const releaseLink = (version: string) =>
	({ to: "/blogs/releases/$version", params: { version } }) as const;

// The old app used the same key, so its visitors hear about this version.
const SEEN = "teensyVersion";

/** Tells someone who used an earlier version what is new, once. */
export function announceRelease(open: () => void) {
	let seen: string | null = null;
	try {
		seen = localStorage.getItem(SEEN);
		localStorage.setItem(SEEN, LATEST);
	} catch {
		// The browser blocks storage, so nothing is known about this person.
	}
	if (seen && seen !== LATEST) {
		toast(`Teensy ${LATEST} is here`, {
			name: "See what’s new",
			run: open,
		});
	}
}
