import { Check, Copy, type LucideProps } from "lucide-react";
import { useState } from "react";
import type { Link, Links } from "@/links/use-links";
import { Button, IconButton } from "@/ui/button";

/** A copy that shows a tick for a moment, in place of a message. */
function useCopy(link: Link, links: Links) {
	const [copied, setCopied] = useState(false);
	const copy = async () => {
		if (await links.copy(link.alias, true)) {
			setCopied(true);
			setTimeout(() => setCopied(false), 1400);
		}
	};
	return { copied, copy };
}

/** Drawn like a pen would. Its line is 23 long. */
const Tick = (props: LucideProps) => (
	<Check {...props} className="animate-tick [stroke-dasharray:23]" />
);

type Props = { link: Link; links: Links };

export function CopyIcon({ link, links }: Props) {
	const { copied, copy } = useCopy(link, links);
	return (
		<IconButton
			tabIndex={-1}
			aria-label={`Copy ${links.short(link.alias)}`}
			title="Copy"
			onClick={copy}
		>
			{copied ? (
				<Tick size={16} strokeWidth={2} />
			) : (
				<Copy size={16} strokeWidth={1.8} />
			)}
		</IconButton>
	);
}

export function CopyButton({ link, links }: Props) {
	const { copied, copy } = useCopy(link, links);
	const Icon = copied ? Tick : Copy;
	return (
		<Button onClick={copy} className="h-9 gap-2 px-3.5">
			<Icon size={15} strokeWidth={2.2} />
			{copied ? "Copied" : "Copy"}
		</Button>
	);
}
