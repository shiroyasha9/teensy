import { ChevronLeft } from "lucide-react";
import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { plural } from "@/links/format";
import { aliasProblem } from "@/links/rules";
import { unlock } from "@/links/use-links";
import { Glass } from "@/look/glass";
import { Button, buttonClass } from "@/ui/button";
import { Hand } from "@/ui/hand";

type Kind = "locked" | "expired" | "missing" | "blocked";

/** What someone sees when a short link does not go straight through. */
export function Visitor({
	kind,
	slug,
	host,
}: {
	kind: Kind;
	slug: string;
	host: string;
}) {
	const [opening, setOpening] = useState(false);
	return (
		<Card pinch={opening}>
			{kind === "locked" ? (
				<Locked slug={slug} onOpen={() => setOpening(true)} />
			) : (
				<Stopped kind={kind} slug={slug} host={host} />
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
	children,
}: {
	pinch?: boolean;
	children: ReactNode;
}) => (
	<main className="relative grid min-h-dvh grid-cols-1 place-items-center px-5 py-24 max-phone:px-4">
		<div className="glass-window glass-edge relative isolate grid w-[min(430px,100%)] grid-cols-1 justify-items-center gap-2.5 rounded-[26px] px-9 pt-10 pb-[34px] text-center">
			<Glass kind="window" />
			<Hand pinch={pinch} className="mb-1.5 size-[76px]" />
			{children}
		</div>
		<a
			href="/"
			className="glass-float glass-edge fixed top-5 left-5 flex h-[46px] items-center gap-[7px] rounded-full pr-[18px] pl-3 font-medium"
		>
			<ChevronLeft size={16} />
			Teensy
		</a>
	</main>
);

const Heading = ({ title, text }: { title: string; text: string }) => (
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
}: {
	kind: Exclude<Kind, "locked">;
	slug: string;
	host: string;
}) {
	const text = {
		expired: {
			title: "This link has expired",
			text: `Whoever made ${host}/${slug} set it to expire. Ask them for a new link.`,
		},
		blocked: {
			title: "This link is blocked",
			text: "It does not lead to a web page, so Teensy won’t open it.",
		},
		missing: {
			title: `Nothing at ${host}/${slug}`,
			text: "Check the spelling. Capital letters count.",
		},
	}[kind];
	const free = kind === "missing" && !aliasProblem(slug);
	return (
		<>
			<Heading {...text} />
			<a
				href={
					free // In quotes, or the router reads a name like 1e5 as a number.
						? `/?new=${encodeURIComponent(JSON.stringify(slug))}`
						: "/"
				}
				className={`${buttonClass()} mt-3`}
			>
				{free ? "Use this name for your link" : "Make your own short link"}
			</a>
		</>
	);
}

function Locked({ slug, onOpen }: { slug: string; onOpen: () => void }) {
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
				title="This link has a password"
				text="The person who sent it to you can tell you what it is."
			/>
			<form onSubmit={send} className="mt-3.5 flex w-full gap-2">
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
