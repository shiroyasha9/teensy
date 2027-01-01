import type { ReactNode } from "react";
import { wallpaperUrl } from "@/look/look";
import { Title } from "./title";
import { SignInButtons } from "./welcome";

type Props = Parameters<typeof SignInButtons>[0] & { host: string };

/** What a feature does, for someone who needs an account to use it. */
const Pitch = ({
	title,
	text,
	children,
	...signIn
}: Omit<Props, "host"> & {
	title: string;
	text: string;
	children: ReactNode;
}) => (
	<>
		<header>
			<Title>{title}</Title>
			<p className="mt-2 max-w-[44ch] text-[15px] text-dim">{text}</p>
		</header>
		{children}
		<div className="grid gap-3">
			<SignInButtons {...signIn} />
			<p className="text-dim">It’s free.</p>
		</div>
	</>
);

export const DomainPitch = ({ host, ...signIn }: Props) => (
	<Pitch
		title="Your own domains"
		text="Use a domain you own for your links, so people see your name first. Sign in to add it, and Teensy shows you each step."
		{...signIn}
	>
		<div className="grid justify-items-start gap-2.5">
			<p className="flex h-11 items-center rounded-xl bg-field px-3.5 text-[15px] text-dim inset-ring inset-ring-line">
				{host}/menu
			</p>
			<p className="flex h-[52px] items-center rounded-2xl bg-on px-4 text-[22px] font-semibold tracking-[-0.03em] inset-ring inset-ring-line">
				go.yourcafe.com<span className="font-normal text-dim">/menu</span>
			</p>
		</div>
	</Pitch>
);

export const PreviewPitch = ({ host, ...signIn }: Props) => (
	<Pitch
		title="Your own preview in chats"
		text="WhatsApp, Slack and others show a small card for a link. Sign in to choose its picture, title and text."
		{...signIn}
	>
		<figure
			aria-label="An example of a card"
			className="w-full max-w-[300px] overflow-hidden rounded-2xl rounded-bl-md bg-field inset-ring inset-ring-line"
		>
			<img
				src={wallpaperUrl("ember", true)}
				alt=""
				className="aspect-[1200/630] w-full object-cover"
			/>
			<figcaption className="grid gap-0.5 px-3.5 pt-2.5 pb-3">
				<b className="text-[15px] font-semibold">Housewarming on Saturday</b>
				<span>Bring snacks, a plant, or just yourself.</span>
				<span className="text-[13px] text-dim">{host}/party</span>
			</figcaption>
		</figure>
	</Pitch>
);
