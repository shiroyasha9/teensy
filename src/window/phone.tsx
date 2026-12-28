import { ClipboardPaste } from "lucide-react";
import { plural } from "@/links/format";
import { PRESS } from "@/ui/button";
import { Hand } from "@/ui/hand";
import { toast } from "@/ui/toast";
import { Wordmark } from "@/ui/wordmark";

/** The top of the phone screen, on the bare wallpaper. */
export const Greeting = ({
	pinch,
	today,
}: {
	pinch: boolean;
	/** How often the links were opened today. Not known without an account. */
	today?: number;
}) => (
	<>
		<div aria-hidden="true" className="scroll-edge hidden max-phone:block" />
		<div className="absolute top-[calc(10px+env(safe-area-inset-top))] left-4 z-10 hidden h-11 items-center gap-2.5 text-on-wall max-phone:flex">
			<Hand pinch={pinch} className="size-[38px]" />
			<span className="grid gap-[3px]">
				<Wordmark className="h-[19px] fill-current" />
				{today !== undefined && (
					<span className="text-[13px] leading-none font-medium tabular-nums">
						{plural(today, "open")} today
					</span>
				)}
			</span>
		</div>
	</>
);

/** Reads the clipboard, so that a copied link needs one tap and no keyboard. */
export async function readClipboard(
	onPaste: (text: string) => void,
	onBlocked: () => void,
) {
	const text = await navigator.clipboard?.readText?.().catch(() => null);
	if (text == null) {
		onBlocked();
	} else if (text.trim()) {
		onPaste(text);
	} else {
		toast("Copy a link first, then paste it here");
	}
}

export const PasteButton = ({ onClick }: { onClick: () => void }) => (
	<button
		type="button"
		aria-label="Paste a link"
		onClick={onClick}
		className={`pop glass-edge relative hidden size-[58px] flex-none place-items-center rounded-full max-phone:grid ${PRESS}`}
	>
		<ClipboardPaste size={23} strokeWidth={2} />
	</button>
);
