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
	wide,
	children,
}: {
	label: string;
	wide?: boolean;
	children: (id: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className={wide ? "col-span-full" : ""}>
			<label htmlFor={id} className="mb-1.5 block text-dim">
				{label}
			</label>
			{children(id)}
		</div>
	);
}
