import type { ComponentProps } from "react";
import { cn } from "./cn";

export const PRESS =
	"transition-transform duration-150 ease-out active:scale-[0.97]";
const LOOK = {
	main: "bg-ink text-on-ink disabled:opacity-45",
	quiet: "bg-on",
	danger: "bg-danger text-white",
};

export const buttonClass = (look: keyof typeof LOOK = "main") =>
	cn(
		"flex h-[42px] w-fit flex-none items-center gap-2.5 rounded-full px-[18px] font-semibold max-phone:h-11",
		PRESS,
		LOOK[look],
	);

export function Button({
	look,
	className,
	...props
}: ComponentProps<"button"> & { look?: keyof typeof LOOK }) {
	return (
		<button
			type="button"
			className={cn(buttonClass(look), className)}
			{...props}
		/>
	);
}

/** A small square button that only shows an icon, so it needs a label. */
export function IconButton({
	className,
	...props
}: ComponentProps<"button"> & { "aria-label": string }) {
	return (
		<button
			type="button"
			className={cn(iconButtonClass, className)}
			{...props}
		/>
	);
}
const iconButtonClass =
	"grid size-8 flex-none place-items-center rounded-[9px] text-dim transition-transform duration-150 ease-out hover:bg-on hover:text-ink active:scale-[0.94] max-phone:size-11";
