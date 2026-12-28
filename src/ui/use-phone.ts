import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 760px)";

export const isPhone = () => matchMedia(QUERY).matches;

/** True on a screen that shows the list and the details one at a time. */
export const usePhone = () =>
	useSyncExternalStore(
		(tell) => {
			const query = matchMedia(QUERY);
			query.addEventListener("change", tell);
			return () => query.removeEventListener("change", tell);
		},
		isPhone,
		() => false,
	);
