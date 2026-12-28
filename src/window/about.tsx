import { Link } from "@tanstack/react-router";
import { Coffee } from "lucide-react";
import { siGithub, siGoogleplay } from "simple-icons";
import { LATEST, releaseLink } from "@/blog/latest";
import { cn } from "@/ui/cn";
import { Droplet } from "@/ui/droplet";
import { Hand } from "@/ui/hand";
import { Mark, VSCODE } from "@/ui/mark";
import { Wordmark } from "@/ui/wordmark";
import { Fact } from "./title";

const REPO = "https://github.com/shiroyasha9/teensy";
// /vscode and /ps are short links themselves, so RESERVED keeps others from taking the names.
const PLACES = [
	{ name: "Code on GitHub", href: REPO, path: siGithub.path },
	{ name: "VS Code extension", href: "/vscode", path: VSCODE },
	{ name: "Android app", href: "/ps", path: siGoogleplay.path },
	{
		name: "Buy me a coffee",
		href: "https://www.buymeacoffee.com/mubinansari",
	},
];

const Icon = ({ path }: { path?: string }) =>
	path ? (
		<Mark path={path} className="size-[17px]" />
	) : (
		<Coffee size={18} strokeWidth={2} className="flex-none" />
	);

export const About = () => (
	<>
		<header className="grid justify-items-start gap-3">
			<Hand className="-ml-1.5 size-[72px]" />
			<Wordmark className="h-9" />
			<p className="max-w-[44ch] text-[15px] text-dim">
				A small link shortener by Mubin Ansari. It is free, it has no ads, and
				anyone can read its code.
			</p>
		</header>
		<ul className="grid grid-cols-2 gap-2.5 max-phone:grid-cols-1">
			{PLACES.map(({ name, href, path }) => (
				<li key={name}>
					<a
						href={href}
						target="_blank"
						rel="noopener noreferrer"
						className="flex h-11 items-center gap-2.5 rounded-xl bg-on px-3.5 font-medium"
					>
						<Icon path={path} />
						{name}
					</a>
				</li>
			))}
		</ul>
		<dl>
			<Fact name={`New in ${LATEST}`}>
				<Link {...NOTES} className={LINK}>
					Read the release notes
				</Link>
			</Fact>
			<Fact name="Something is wrong">
				<a
					href={`${REPO}/issues`}
					target="_blank"
					rel="noopener noreferrer"
					className={LINK}
				>
					Tell me on GitHub
				</a>
			</Fact>
			<Fact name="Kept when a link is opened">The time, not who opened it</Fact>
			<Fact name="Kept when you sign in">Your name, email and photo</Fact>
		</dl>
	</>
);
const NOTES = { ...releaseLink(LATEST), preload: "intent" } as const;
const LINK = "text-pop-ink underline underline-offset-3";

/** The strip under the window, and under every page a visitor of a link can land on. */
export const Footer = ({
	tabs,
	className,
}: {
	/** In the window the first three are its tabs. */
	tabs?: {
		open: "home" | "notes" | "about";
		onHome: () => void;
		onNotes: () => void;
		onAbout: () => void;
	};
	className?: string;
}) => (
	<footer
		className={cn(
			"glass-menu glass-edge relative flex h-11 items-center gap-1 rounded-full px-1.5 text-[13px] font-medium",
			className,
		)}
	>
		{tabs ? (
			<Droplet
				at={["home", "notes", "about"].indexOf(tabs.open)}
				role="navigation"
				aria-label="Teensy"
			>
				<button
					type="button"
					data-drop-item
					aria-current={tabs.open === "home" ? "page" : undefined}
					onClick={tabs.onHome}
					className={TAB}
				>
					<Wordmark className="h-[17px]" />
				</button>
				<Link
					{...NOTES}
					data-drop-item
					aria-current={tabs.open === "notes" ? "page" : undefined}
					onClick={tabs.onNotes}
					className={TAB}
				>
					New in {LATEST}
				</Link>
				<button
					type="button"
					data-drop-item
					aria-current={tabs.open === "about" ? "page" : undefined}
					onClick={tabs.onAbout}
					className={TAB}
				>
					About
				</button>
			</Droplet>
		) : (
			<>
				<a href="/" className={cn(TAB, "hover:bg-on")}>
					<Wordmark className="h-[17px]" />
				</a>
				<Link {...NOTES} className={cn(TAB, "hover:bg-on")}>
					New in {LATEST}
				</Link>
			</>
		)}
		<span className="mx-1 h-4 w-px bg-line" />
		{PLACES.map(({ name, href, path }) => (
			<a
				key={name}
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={name}
				title={name}
				className="grid h-8 w-8 place-items-center rounded-full text-dim hover:bg-on hover:text-pop-ink max-phone:h-11"
			>
				<Icon path={path} />
			</a>
		))}
	</footer>
);
const TAB = "flex h-8 items-center rounded-full px-3.5 max-phone:h-11";
