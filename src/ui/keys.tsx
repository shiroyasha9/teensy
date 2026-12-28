import { useSyncExternalStore } from "react";

const OTHER: Record<string, string> = {
	"⌘": "Ctrl",
	"⌥": "Alt",
	"⌫": "Backspace",
};
const never = () => () => undefined;

function useMac() {
	return useSyncExternalStore(
		never,
		() => /Mac|iPhone|iPad/.test(navigator.platform),
		() => true,
	);
}

/** Keys to press, separated by spaces and written for a Mac: "⌘ K". */
export function Keys({ keys, plain }: { keys: string; plain?: boolean }) {
	const mac = useMac();
	const names = keys.split(" ").map((key) => (mac ? key : (OTHER[key] ?? key)));
	if (plain) {
		return <kbd className="font-sans">{names.join(mac ? "" : " ")}</kbd>;
	}
	return (
		<span className="inline-flex gap-1 text-dim">
			{names.map((key) => (
				<kbd
					key={key}
					className="inline-grid h-[22px] min-w-[22px] place-items-center rounded-[7px] border border-key px-[5px] font-sans text-[12.5px] leading-none font-medium"
				>
					{key}
				</kbd>
			))}
		</span>
	);
}
