import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui/cn";

/** A part of a form that most people leave closed. */
export const Fold = ({
	name,
	open,
	onToggle,
	children,
}: {
	name: string;
	open: boolean;
	onToggle: () => void;
	children: ReactNode;
}) => (
	<div className="col-span-full grid grid-cols-1 gap-3">
		<button
			type="button"
			aria-expanded={open}
			onClick={onToggle}
			className="flex min-h-8 items-center gap-1.5 justify-self-start text-dim hover:text-ink max-phone:min-h-11"
		>
			<ChevronDown
				size={16}
				className={cn("transition-transform", !open && "-rotate-90")}
			/>
			{name}
		</button>
		{open && children}
	</div>
);
