import { cn } from "./cn";

/** The pinching hand of the logo. It pinches once each time `pinch` turns true. */
export const Hand = ({
	pinch = false,
	className,
}: {
	pinch?: boolean;
	className?: string;
}) => (
	<img
		src="/icon.png"
		alt=""
		width={112}
		height={112}
		className={cn(pinch && "animate-pinch", className)}
	/>
);
