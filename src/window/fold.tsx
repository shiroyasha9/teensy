import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui/cn";

/** A part of a form that most people leave closed. */
export const Fold = ({
	name,
	detail,
	open,
	onToggle,
	children,
}: {
	name: string;
	detail: string;
	open: boolean;
	onToggle: () => void;
	children: ReactNode;
}) => (
	<div className="col-span-full grid grid-cols-1 gap-3">
		<button
			type="button"
			aria-expanded={open}
			onClick={onToggle}
			className="flex min-h-8 items-center gap-1.5 justify-self-start max-phone:min-h-11"
		>
			<ChevronDown
				size={16}
				className={cn("text-dim transition-transform", !open && "-rotate-90")}
			/>
			{name}
			<span className="ml-1 text-[13px] text-dim">{detail}</span>
		</button>
		{open && children}
	</div>
);
