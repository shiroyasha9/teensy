import { Clock, Lock, type LucideIcon, SearchX, ShieldX } from "lucide-react";
import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { claimPath, plural } from "@/links/format";
import { aliasProblem } from "@/links/rules";
import { unlock } from "@/links/use-links";
import { Glass } from "@/look/glass";
import { Snow } from "@/look/snow";
import { Button, buttonClass } from "@/ui/button";
import { cn } from "@/ui/cn";
import { Hand } from "@/ui/hand";
import { Wordmark } from "@/ui/wordmark";
import { Footer } from "./about";
import { Name } from "./title";

type Kind = "locked" | "expired" | "missing" | "blocked";

const BADGES = {
	locked: Lock,
	expired: Clock,
	missing: SearchX,
	blocked: ShieldX,
};

/** What someone sees when a short link does not go straight through. */
export function Visitor({
	kind,
	slug,
	host,
	home,
}: {
	kind: Kind;
	slug: string;
	host: string;
	/** Teensy's own address, when this is shown on someone's domain. */
	home: string | null;
}) {
	const [opening, setOpening] = useState(false);
	return (
		<Card pinch={opening} badge={BADGES[kind]} home={home}>
			{kind === "locked" ? (
				<Locked slug={slug} host={host} onOpen={() => setOpening(true)} />
			) : (
				<Stopped kind={kind} slug={slug} host={host} home={home} />
			)}
		</Card>
	);
}

export const Problem = () => (
	<Card>
		<Heading
			title="Teensy has a problem"
			text="Nothing is lost. Wait a moment, then try again."
		/>
		<Button onClick={() => location.reload()} className="mt-3">
			Try again
		</Button>
	</Card>
);

const Card = ({
	pinch,
	badge: Badge,
	home,
	children,
}: {
	pinch?: boolean;
	badge?: LucideIcon;
	home?: string | null;
	children: ReactNode;
}) => (
	<main className="relative grid min-h-dvh grid-cols-1 place-items-center px-5 py-24 max-phone:px-4">
		<Snow />
		<div className="glass-window glass-edge relative isolate grid w-[min(430px,100%)] grid-cols-1 justify-items-center gap-2.5 rounded-[26px] px-9 pt-10 pb-[34px] text-center">
			<Glass kind="window" />
			<div className="relative mb-1.5">
				<Hand pinch={pinch} className="size-[76px]" />
				{Badge && (
					<span className="absolute -right-1 bottom-0 grid size-[30px] place-items-center rounded-full bg-ink text-on-ink">
						<Badge size={16} strokeWidth={2.2} />
					</span>
				)}
			</div>
			{children}
		</div>
		{/* On someone's domain it only says who opens the links. */}
		{home ? (
			<a
				href={home}
				className="glass-menu glass-edge fixed bottom-6 flex h-11 items-center gap-2 rounded-full px-5 text-[13px] font-medium"
			>
				<span className="text-dim">Short links by</span>
				<Wordmark className="h-[17px]" />
			</a>
		) : (
			<Footer className="fixed bottom-6" />
		)}
	</main>
);

const Heading = ({ title, text }: { title: ReactNode; text: string }) => (
	<>
		<h1 className="text-[25px] leading-[1.2] font-semibold tracking-[-0.03em] wrap-anywhere">
			{title}
		</h1>
		<p className="max-w-[34ch] text-[15.5px] text-balance text-dim">{text}</p>
	</>
);

function Stopped({
	kind,
	slug,
	host,
	home,
}: {
	kind: Exclude<Kind, "locked">;
	slug: string;
	host: string;
	home: string | null;
}) {
	const text = {
		expired: {
			title: "This link has expired",
			text: `Whoever made ${host}/${slug} set it to expire. Ask them for a new link.`,
		},
		blocked: {
			title: "Teensy stopped this link",
			text: "It does not lead to a web page, so nothing was opened. Ask the person who sent it what it was for.",
		},
		missing: {
			title: (
				<>
					Nothing at {host}/<wbr />
					<Name>{slug}</Name>
				</>
			),
			text: "Check the spelling. Capital letters count.",
		},
	}[kind];
	const free = kind === "missing" && !aliasProblem(slug);
	return (
		<>
			<Heading {...text} />
			{!home && (
				<a
					href={free ? claimPath(slug) : "/"}
					className={`${buttonClass("quiet")} mt-3`}
				>
					{free ? "Create a link with this name" : "Create your own link"}
				</a>
			)}
		</>
	);
}

function Locked({
	slug,
	host,
	onOpen,
}: {
	slug: string;
	host: string;
	onOpen: () => void;
}) {
	const [password, setPassword] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => {
		input.current?.focus();
		// Back from the destination, some browsers show this page as it was left: busy, with the password in it.
		const onShow = (e: PageTransitionEvent) => e.persisted && location.reload();
		addEventListener("pageshow", onShow);
		return () => removeEventListener("pageshow", onShow);
	}, []);

	const send = async (e: FormEvent) => {
		e.preventDefault();
		if (!password || busy) {
			return;
		}
		setBusy(true);
		const result = await unlock({
			data: { slug, password, query: location.search },
		}).catch(() => null);
		if (result?.ok) {
			onOpen();
			location.assign(result.url);
			return;
		}
		setBusy(false);
		setPassword("");
		setMessage(whyNot(result));
		input.current?.focus();
	};
	return (
		<>
			<Heading
				title={
					<>
						{host}/<wbr />
						<Name>{slug}</Name> needs a password
					</>
				}
				text="Ask the person who sent you the link."
			/>
			<form
				onSubmit={send}
				className={cn("mt-3.5 flex w-full gap-2", message && "animate-refuse")}
			>
				<input
					ref={input}
					type="password"
					value={password}
					onChange={(e) => {
						setPassword(e.target.value);
						setMessage("");
					}}
					placeholder="Password"
					aria-label="Password"
					aria-invalid={!!message}
					autoComplete="off"
					className="h-11 min-w-0 flex-1 rounded-full bg-field px-[18px] text-base inset-ring inset-ring-line outline-0 focus:inset-ring-2 focus:inset-ring-ink"
				/>
				<Button type="submit" disabled={!password || busy} className="h-11">
					{busy ? "Opening…" : "Open link"}
				</Button>
			</form>
			<p role="status" className="min-h-[21px] text-bad">
				{message}
			</p>
		</>
	);
}

function whyNot(result: Awaited<ReturnType<typeof unlock>> | null) {
	if (!result || result.ok) {
		return "Teensy could not be reached. Try again";
	}
	if ("gone" in result) {
		return "This link stopped working in the meantime";
	}
	return result.left > 0
		? `That’s not the password. ${plural(result.left, "try", "tries")} left.`
		: "Too many wrong passwords. Try again in 10 minutes.";
}
