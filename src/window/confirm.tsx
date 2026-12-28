import { type ReactNode, useState } from "react";
import { Button } from "@/ui/button";

/** Asks once more before something that can't be undone. */
export function Confirm({
	children,
	name,
	doing,
	onConfirm,
	keep,
	onKeep,
}: {
	children: ReactNode;
	name: string;
	/** What the button says while it runs. */
	doing: string;
	onConfirm: () => Promise<void>;
	keep: string;
	onKeep: () => void;
}) {
	const [busy, setBusy] = useState(false);
	return (
		<div className="flex flex-wrap gap-2.5">
			<p className="w-full">{children}</p>
			<Button
				look="danger"
				disabled={busy}
				onClick={async () => {
					setBusy(true);
					await onConfirm();
					setBusy(false);
				}}
			>
				{busy ? doing : name}
			</Button>
			<Button look="quiet" onClick={onKeep}>
				{keep}
			</Button>
		</div>
	);
}
