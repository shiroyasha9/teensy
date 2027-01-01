import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/ui/cn";

export const BOX =
	"h-[42px] w-full rounded-xl bg-field px-3 text-[15px] outline-0 inset-ring inset-ring-line focus:inset-ring-2 focus:inset-ring-ink max-phone:h-11 max-phone:text-base";

export const TextBox = (props: ComponentProps<"input">) => (
	<input
		autoComplete="off"
		autoCapitalize="off"
		spellCheck={false}
		data-1p-ignore
		{...props}
		className={cn(BOX, props.className)}
	/>
);

export function Field({
	label,
	note,
	wide,
	children,
}: {
	label: string;
	/** Next to the label, so that it moves nothing when it comes. */
	note?: string;
	wide?: boolean;
	children: (id: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className={wide ? "col-span-full" : ""}>
			<div className="mb-1.5 flex items-baseline justify-between gap-3 text-dim">
				<label htmlFor={id}>{label}</label>
				<span aria-live="polite" className="truncate text-[13px]">
					{note}
				</span>
			</div>
			{children(id)}
		</div>
	);
}
