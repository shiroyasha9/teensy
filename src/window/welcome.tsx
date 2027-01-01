import { Bookmark, ChartNoAxesColumn, Globe, ImagePlus } from "lucide-react";
import { siGoogle } from "simple-icons";
import { Button } from "@/ui/button";
import { cn } from "@/ui/cn";
import { Favicon } from "@/ui/favicon";
import { Hand } from "@/ui/hand";
import { Mark } from "@/ui/mark";
import { Chip } from "./rows";
import { Title } from "./title";

const LONG =
	"https://www.google.com/maps/dir/Bengaluru/Goa/@14.02,74.9,8z/data=!4m2!4m1!3e0";
const PERKS = [
	["violet", Bookmark, "Change a link after you share it"],
	["blue", ChartNoAxesColumn, "Count the opens"],
	["pink", ImagePlus, "Choose the preview in chats"],
] as const;
const DOMAINS = ["teal", Globe, "Use a domain of your own"] as const;

export const GoogleMark = () => (
	<Mark path={siGoogle.path} className="size-4" />
);

type Props = {
	/** Not signed in. Otherwise it is an account without links. */
	guest: boolean;
	busy: boolean;
	onGoogle: () => void;
	/** Set where people can also use a username. */
	onSignUp?: () => void;
	/** People can add a domain of their own. */
	domains: boolean;
};

export const SignInButtons = ({
	busy,
	onGoogle,
	onSignUp,
}: Pick<Props, "busy" | "onGoogle" | "onSignUp">) => (
	<div className="flex flex-wrap gap-2.5">
		<Button onClick={onGoogle}>
			<GoogleMark />
			{busy ? "Waiting for Google…" : "Sign in with Google"}
		</Button>
		{onSignUp && (
			<Button look="quiet" onClick={onSignUp}>
				Use a username
			</Button>
		)}
	</div>
);

/** Shows what Teensy does: a long link, and the short one the hand makes of it. */
const Example = ({ guest, busy }: Pick<Props, "guest" | "busy">) => (
	<div className="grid grid-cols-1 gap-6">
		<Title className="text-[34px] max-phone:text-[44px] max-phone:leading-[0.98]">
			Long links, pinched short.
		</Title>
		<div className="grid grid-cols-1 gap-3 text-ink">
			<p className="phone-glass flex h-11 items-center gap-2.5 overflow-hidden rounded-xl mask-r-from-70% px-3.5 text-[15px] whitespace-nowrap text-dim phone:bg-field phone:inset-ring phone:inset-ring-line">
				<Favicon url={LONG} className="size-4" />
				{LONG}
			</p>
			<p className="flex items-center">
				<span className="phone-glass flex h-[52px] items-center rounded-2xl pr-9 pl-4 text-[22px] font-semibold tracking-[-0.03em] phone:bg-on phone:inset-ring phone:inset-ring-line">
					<span className="font-normal text-dim">teensy.tech/</span>goa-trip
				</span>
				<Hand
					pinch
					className="relative -ml-7 size-[84px] [animation-delay:500ms]"
					key={String(busy)}
				/>
			</p>
		</div>
		{guest ? (
			<p className="text-[17px]">
				Paste yours above. You get a QR code too.{" "}
				<span className="phone:text-dim">Free, no account needed.</span>
			</p>
		) : (
			<p className="max-w-[40ch] text-[17px]">
				Paste your first link above. You get a short one that is easy to say,
				and you can see how often it is opened.
			</p>
		)}
	</div>
);

const Perks = ({ busy, onGoogle, onSignUp, domains }: Omit<Props, "guest">) => (
	<div className="grid gap-4">
		<p className="text-dim">With an account</p>
		<ul className={cn("grid gap-3", domains ? "grid-cols-2" : "grid-cols-3")}>
			{(domains ? [...PERKS, DOMAINS] : PERKS).map(([hue, icon, name]) => (
				<li
					key={name}
					className={cn(
						"leading-snug",
						domains ? "flex items-center gap-2.5" : "grid content-start gap-2",
					)}
				>
					<Chip hue={hue} icon={icon} />
					{name}
				</li>
			))}
		</ul>
		<SignInButtons busy={busy} onGoogle={onGoogle} onSignUp={onSignUp} />
	</div>
);

/** What the details show before anything is selected. */
export const Welcome = ({ guest, busy, ...perks }: Props) => (
	<div className="flex min-h-full flex-col px-2.5">
		<div className="my-auto">
			<Example guest={guest} busy={busy} />
		</div>
		{guest && (
			<div className="border-t border-line pt-5">
				<Perks busy={busy} {...perks} />
			</div>
		)}
	</div>
);

/** On the wallpaper of a phone, over the list. */
export const PhoneExample = ({ guest, busy }: Props) => (
	<div className="hidden px-2 pt-7 pb-6 text-on-wall max-phone:block">
		<Example guest={guest} busy={busy} />
	</div>
);

export const PhonePerks = (props: Props) => (
	<section className="phone-glass mt-3 hidden rounded-[28px] p-5 max-phone:block">
		<Perks {...props} />
	</section>
);
