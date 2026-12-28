import type { User } from "@/links/use-links";
import { cn } from "./cn";

/** The photo from Google over the first letter of the name, which stays when the photo does not load. */
export const Avatar = ({
	user,
	className,
}: {
	user: User;
	className?: string;
}) => (
	<span
		className={cn(
			"pop relative grid flex-none place-items-center overflow-hidden rounded-full font-semibold",
			className,
		)}
	>
		{user.name[0]}
		{user.image && (
			<img
				src={user.image}
				alt=""
				referrerPolicy="no-referrer"
				className="absolute inset-0 size-full object-cover"
			/>
		)}
	</span>
);
