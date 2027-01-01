import { useHydrated } from "@tanstack/react-router";
import { ChevronDown, Shuffle } from "lucide-react";
import {
	type ComponentProps,
	type ReactNode,
	type Ref,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import { chatName, expiryText, leadsTo, plural, pretty } from "@/links/format";
import {
	aliasProblem,
	asLink,
	DAY,
	GUEST_DAYS,
	HOUR,
	MAX_HOURS,
	newAlias,
	parseUrl,
	readInput,
	TAGS,
	type TypedLink,
	withTag,
} from "@/links/rules";
import type { Card, Link, LinkChange, Links } from "@/links/use-links";
import { Button, IconButton } from "@/ui/button";
import { cn } from "@/ui/cn";
import { Favicon } from "@/ui/favicon";
import { Hand } from "@/ui/hand";
import { cardChange, ChatCard, NO_CARD } from "./chat-card";
import { Fold } from "./fold";
import { BOX, Field, TextBox } from "./text-box";
import { Title } from "./title";

const EXPIRY = [
	["", "Never"],
	["1", "In an hour"],
	["8", "In 8 hours"],
	["24", "In a day"],
	["168", "In a week"],
	["720", "In a month"],
	["date", "On a date…"],
] as const;

/** `expires` is a number of hours, the last day as in 2027-01-31, or "date" while that is not filled in. */
const isDate = (expires: string) => expires === "date" || expires.includes("-");
const hoursOf = (expires: string) =>
	isDate(expires)
		? // Not the last second: by the time it is saved, that would be the next day.
			(Date.parse(`${expires}T23:55:00`) - Date.now()) / HOUR
		: Number(expires);
const dateProblem = (expires: string) => {
	if (!isDate(expires)) {
		return "";
	}
	if (expires === "date") {
		return "Choose the last day";
	}
	const hours = hoursOf(expires);
	if (hours > MAX_HOURS) {
		return "Choose a date in the next 10 years";
	}
	return hours > 0 ? "" : "That day is already over";
};

/** The domains that someone can make links on, apart from Teensy's own. */
const readyDomains = (links: Links) =>
	links.domains.filter((d) => d.verified).map((d) => d.name);

function NameField({
	links,
	domain,
	onDomain,
	value,
	onChange,
	onShuffle,
	link,
}: {
	links: Links;
	domain: string | null;
	onDomain: (domain: string | null) => void;
	value: string;
	onChange: (alias: string) => void;
	onShuffle?: () => void;
	/** The link that has a name already. */
	link?: Link;
}) {
	const own = readyDomains(links);
	const host = domain ?? links.host;
	// The name with a space after it, which becomes a dash once something follows. A phone adds one after a word that it completes.
	const [spaced, setSpaced] = useState("");
	// Some old names have a space, and can be typed back.
	const dash = link?.alias.includes(" ") ? " " : "-";
	const moves = value !== link?.alias || domain !== link.domain;
	const capitals =
		moves && /[A-Z]/.test(value) ? "People have to type the capitals too" : "";
	return (
		<Field
			label="Name"
			note={
				link && moves ? "The old link and QR code will stop working" : capitals
			}
			wide
		>
			{(id) => (
				<div className="flex items-center rounded-xl bg-field pl-3 inset-ring inset-ring-line focus-within:inset-ring-2 focus-within:inset-ring-ink">
					<span className="relative flex max-w-[55%] flex-none items-center text-[15px] text-dim max-phone:text-base">
						<span className="truncate">{host}</span>
						{own.length > 0 && (
							<>
								<ChevronDown size={14} className="mx-0.5 flex-none" />
								<select
									aria-label="Domain"
									value={domain ?? ""}
									onChange={(e) => onDomain(e.target.value || null)}
									className="absolute inset-0 cursor-pointer appearance-none text-base opacity-0"
								>
									<option value="">{links.host}</option>
									{own.map((name) => (
										<option key={name} value={name}>
											{name}
										</option>
									))}
								</select>
							</>
						)}
						/
					</span>
					<TextBox
						id={id}
						name="alias"
						value={spaced === value && value ? `${value} ` : value}
						onChange={({ target }) => {
							const typed = target.value;
							const at = target.selectionStart ?? typed.length;
							const name = typed.trim().replace(/\s+/g, dash);
							if (at < typed.length && name !== typed) {
								// React would put the cursor at the end.
								target.value = name;
								target.setSelectionRange(at, at);
							}
							setSpaced(/\s$/.test(typed) ? name : "");
							onChange(name);
						}}
						onFocus={(e) => e.target.select()}
						className="bg-transparent pl-px font-semibold inset-ring-0 focus:inset-ring-0"
					/>
					{onShuffle && (
						<IconButton
							aria-label="Suggest another name"
							title="Suggest another name"
							onClick={onShuffle}
							className="mr-1.5"
						>
							<Shuffle size={16} strokeWidth={1.8} />
						</IconButton>
					)}
				</div>
			)}
		</Field>
	);
}

function Options({
	password,
	setPassword,
	expires,
	setExpires,
	fallback,
	setFallback,
	link,
}: {
	password: string | null;
	setPassword: (password: string | null) => void;
	expires: string;
	setExpires: (expires: string) => void;
	fallback: string;
	setFallback: (address: string) => void;
	link?: Link;
}) {
	const isSet = link?.locked && password !== null;
	return (
		<>
			<Field label="Password">
				{(id) => (
					<TextBox
						id={id}
						name="password"
						value={password ?? ""}
						onChange={(e) => setPassword(e.target.value)}
						placeholder={isSet ? "On. Type a new one" : "None"}
					/>
				)}
			</Field>
			<Field label="Expires">
				{(id) => (
					<div className="relative">
						<select
							id={id}
							value={isDate(expires) ? "date" : expires}
							onChange={({ target: { value } }) =>
								setExpires(value === "date" ? inAMonth() : value)
							}
							className={`${BOX} appearance-none pr-9`}
						>
							{link?.expiresAt && (
								<option value="keep">{expiryText(link)}</option>
							)}
							{EXPIRY.map(([value, name]) => (
								<option key={value} value={value}>
									{name}
								</option>
							))}
						</select>
						<ChevronDown
							size={16}
							className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-dim"
						/>
					</div>
				)}
			</Field>
			{isDate(expires) && (
				<Field label="Last day" wide>
					{(id) => (
						<TextBox
							id={id}
							type="date"
							// Not controlled: a date that is half typed has no value.
							defaultValue={expires}
							onChange={(e) => setExpires(e.target.value || "date")}
						/>
					)}
				</Field>
			)}
			{expires && (
				<Field label="After that, send people to" wide>
					{(id) => (
						<TextBox
							id={id}
							name="fallback"
							value={fallback}
							onChange={(e) => setFallback(e.target.value)}
							placeholder="Optional. Without it they see that it has expired"
						/>
					)}
				</Field>
			)}
			{isSet && (
				<button
					type="button"
					onClick={() => setPassword(null)}
					className="col-span-full min-h-8 justify-self-start underline underline-offset-3 max-phone:min-h-11"
				>
					Remove password
				</button>
			)}
		</>
	);
}

const inAMonth = () =>
	new Date(Date.now() + 30 * DAY).toLocaleDateString("en-CA");

const TAG_NAMES = {
	utm_source: ["Source", "newsletter"],
	utm_medium: ["Medium", "email"],
	utm_campaign: ["Campaign", "diwali-sale"],
} as const;

/** Fields for the campaign tags in a web address. They write into the address itself. */
function Tags({
	url,
	onChange,
}: {
	url?: string;
	onChange: (url: string) => void;
}) {
	const params = url && /^https?:/i.test(url) && parseUrl(url)?.searchParams;
	const [open, setOpen] = useState(
		!!params && TAGS.some((tag) => params.has(tag)),
	);
	if (!(params && url)) {
		return null;
	}
	return (
		<Fold
			name="Campaign tags"
			detail="Only if you use website analytics"
			open={open}
			onToggle={() => setOpen(!open)}
		>
			<div className="grid grid-cols-3 gap-3 max-phone:grid-cols-1">
				{TAGS.map((tag) => (
					<Field key={tag} label={TAG_NAMES[tag][0]}>
						{(id) => (
							<TextBox
								id={id}
								value={params.get(tag) ?? ""}
								onChange={(e) => onChange(withTag(url, tag, e.target.value))}
								placeholder={TAG_NAMES[tag][1]}
							/>
						)}
					</Field>
				))}
			</div>
			<p className="text-[13px] text-dim">
				Added to the address, so your analytics can tell where a visit came
				from.
			</p>
		</Fold>
	);
}

const Form = ({
	onSave,
	...props
}: ComponentProps<"form"> & { onSave: () => Promise<void> }) => (
	<form
		className="grid grid-cols-2 gap-4"
		onSubmit={(e) => {
			e.preventDefault();
			void onSave();
		}}
		{...props}
	/>
);

export const Submit = ({
	children,
	disabled,
	problem,
	hint,
	fix,
	onCancel,
}: {
	children: ReactNode;
	disabled: boolean;
	problem: string;
	hint?: string;
	/** What someone can do about the problem. */
	fix?: { name: string; run: () => void };
	onCancel?: () => void;
}) => (
	<div className="col-span-full mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
		<Button type="submit" disabled={disabled}>
			{children}
		</Button>
		{onCancel && (
			<Button look="quiet" onClick={onCancel}>
				Cancel
			</Button>
		)}
		<p
			role="status"
			className={cn("w-full empty:-mt-2.5", problem ? "text-bad" : "text-dim")}
		>
			{problem || hint}{" "}
			{problem && fix && (
				<button
					type="button"
					onClick={fix.run}
					className="min-h-8 font-semibold text-ink underline underline-offset-3 max-phone:min-h-11"
				>
					{fix.name}
				</button>
			)}
		</p>
	</div>
);

type Name = Pick<Link, "alias" | "domain">;
const hasName =
	({ alias, domain }: Name) =>
	(l?: Link) =>
		l?.alias === alias && l.domain === domain;

const nameProblem = ({ alias, domain }: Name, links: Link[], self?: Link) => {
	const same = hasName({ alias, domain });
	if (same(self)) {
		return "";
	}
	return links.some(same)
		? `You already have a link called ${alias}`
		: aliasProblem(alias, !!domain);
};

/** The second address of a link that expires: undefined while it is not a full link yet. */
const readFallback = (address: string, was?: string | null) =>
	address === (was ?? "")
		? (was ?? null)
		: address
			? asLink(readInput(address))?.url
			: null;
export const NOT_FULL = "That is not a full link yet";

/** What the form of a new link and of an old one (`link`) have in common. */
function useDraft({
	links,
	link,
	alias,
	url,
	domain: first,
}: {
	links: Links;
	link?: Link;
	alias: string;
	/** Where it goes, once that is a full link. */
	url?: string;
	domain: string | null;
}) {
	const [domain, setDomain] = useState(first);
	const [password, setPassword] = useState<string | null>("");
	const [expires, setExpires] = useState(link?.expiresAt ? "keep" : "");
	const [fallback, setFallback] = useState(link?.fallback ?? "");
	const [card, setCard] = useState<Card | null>(link?.card ?? null);
	const [loading, setLoading] = useState(false);
	const [busy, setBusy] = useState(false);
	const [refused, setRefused] = useState<{ message: string; of: unknown[] }>();

	const now = [alias, url, domain, password, expires, fallback, card];
	const next = readFallback(fallback, link?.fallback);
	const site = links.short({ alias, domain });
	return {
		domain,
		password,
		expires,
		/** The second address, or null for none. */
		next: (expires && next) || null,
		card,
		/** Saving now would leave out the picture. */
		loading,
		busy,
		site,
		nameProblem: nameProblem({ alias, domain }, links.links, link),
		problem:
			dateProblem(expires) || (expires && next === undefined ? NOT_FULL : ""),
		/** Why the server refused it, until something in the form is different. */
		refused: refused?.of.every((x, i) => x === now[i]) ? refused.message : "",
		async submit<T extends { ok: true } | { ok: false; message: string }>(
			send: () => Promise<T>,
		) {
			// The day can end while the form is open.
			const late = dateProblem(expires);
			if (late) {
				setRefused({ message: late, of: now });
				return null;
			}
			setBusy(true);
			const result = await send();
			setBusy(false);
			if (!result.ok) {
				setRefused({ message: result.message, of: now });
			}
			return result;
		},
		name: { links, domain, onDomain: setDomain },
		options: {
			password,
			setPassword,
			expires,
			setExpires,
			fallback,
			setFallback,
			link,
		},
		chat: {
			card,
			site,
			onLoading: setLoading,
			// Text can be typed while a picture is still on its way.
			onChange: (part: Partial<Card>) =>
				setCard((old) => ({ ...(old ?? NO_CARD), ...part })),
		},
	};
}

/** Both addresses, in bars as long as they are. The short one gets pinched out of the long one. */
const Shorter = ({ url, short }: { url: string; short: string }) => (
	<div className="tinted grid grid-cols-1 gap-2">
		<p className="flex h-9 items-center gap-2 rounded-full bg-tint/30 px-3">
			<Favicon url={url} className="size-4" />
			<span className="min-w-0 flex-1 truncate">{pretty(url)}</span>
			<span className="flex-none text-dim">
				{plural(url.length, "character")}
			</span>
		</p>
		{/* The count goes to a line nobody sees when there is no room for it. */}
		<div className="flex h-10 flex-wrap items-center overflow-hidden">
			<p
				style={{ width: `${(short.length / url.length) * 100}%` }}
				className="flex h-9 max-w-[70%] min-w-fit animate-shorten items-center overflow-hidden rounded-full bg-sun pr-6 pl-3 font-semibold whitespace-nowrap text-black"
			>
				{short}
			</p>
			<Hand pinch className="-ml-5 size-10 [animation-delay:620ms]" />
			<span className="ml-2 flex-none text-dim">
				{plural(short.length, "character")}
			</span>
		</div>
	</div>
);

export type CreateHandle = {
	save: (more?: { expiresInHours: number }) => void;
	focus: (field: "alias" | "password") => void;
};

/** What was typed in the search field (`typed`), or an empty form with its own address field. */
export function Create({
	typed,
	name,
	atHome,
	showCard,
	links,
	onSignIn,
	onShow,
	onDone,
	ref,
}: {
	typed?: TypedLink;
	name?: string;
	/** Starts on Teensy's own address: the link was begun there, before signing in or on a page without a link. */
	atHome?: boolean;
	/** They came to make a preview for chats. */
	showCard?: boolean;
	links: Links;
	/** Gets what to type in the search field to have this link back. */
	onSignIn: (draft: string) => void;
	/** Selects a link that they have already. */
	onShow: (link: Link) => void;
	onDone: (link: Link) => void;
	ref?: Ref<CreateHandle>;
}) {
	const hydrated = useHydrated();
	const [made] = useState(hydrated ? newAlias : links.firstAlias);
	const [chosen, setChosen] = useState(name);
	const alias = chosen ?? ((typed?.kind === "url" && typed.alias) || made);
	const [address, setAddress] = useState("");
	const form = useRef<HTMLFormElement>(null);

	// With campaign tags, for as long as the address they were added to stays.
	const [tagged, setTagged] = useState({ from: "", url: "" });
	const given = typed ?? asLink(readInput(address));
	const target =
		typed && tagged.from === typed.url ? { ...typed, url: tagged.url } : given;
	// Where the last link was made: someone with a domain of their own keeps using it.
	const last = links.links[0]?.domain ?? null;
	const draft = useDraft({
		links,
		alias,
		url: target?.url,
		domain: last && !atHome && readyDomains(links).includes(last) ? last : null,
	});
	const { domain, busy, loading } = draft;
	const problem =
		draft.nameProblem || (address && !target ? NOT_FULL : "") || draft.problem;

	const save = async (more?: { expiresInHours: number }) => {
		if (problem || !target || busy || loading) {
			return;
		}
		const result = await draft.submit(() =>
			links.create({
				url: target.url,
				alias,
				domain,
				password: draft.password || undefined,
				expiresInHours: hoursOf(draft.expires) || undefined,
				fallback: draft.next ?? undefined,
				card: cardChange(draft.card) ?? undefined,
				...more,
			}),
		);
		if (result?.ok && result.link) {
			onDone(result.link);
		}
	};
	useImperativeHandle(ref, () => ({
		save,
		focus: (field) =>
			form.current
				?.querySelector<HTMLInputElement>(`[name=${field}]`)
				?.focus({ preventScroll: true }),
	}));

	const short = draft.site.length;
	const shorter = target && short <= target.url.length * 0.7 && (
		<Shorter url={target.url} short={draft.site} />
	);
	const namesake = links.links.find(hasName({ alias, domain }));
	const twin = typed && target && links.links.find(leadsTo(target.url));
	return (
		<>
			<header>
				<Title host={domain ?? links.host}>{alias || "…"}</Title>
				{/* The bars say it too. */}
				{!(typed && shorter) && (
					<p className="mt-2 flex items-center gap-2 text-dim">
						{target ? (
							<>
								<Favicon url={target.url} className="size-4" />
								<span className="truncate">
									{target.kind === "phone"
										? chatName(target.number)
										: pretty(target.url)}
								</span>
							</>
						) : (
							"Paste a link or a phone number below"
						)}
					</p>
				)}
				{given?.kind === "phone" && given.guessed && (
					<p className="mt-1 text-dim">
						Not an Indian number? Start with + and the country code.
					</p>
				)}
			</header>
			{typed && shorter}
			{twin && (
				<div className="flex items-center gap-4 rounded-2xl bg-on py-3 pr-3 pl-4">
					<p className="min-w-0 flex-1">
						You already have a link to this page:{" "}
						<b className="font-semibold wrap-anywhere">{links.short(twin)}</b>
					</p>
					<Button look="quiet" onClick={() => onShow(twin)}>
						Show it
					</Button>
				</div>
			)}
			<Form ref={form} onSave={() => save()}>
				{!typed && (
					<Field label="Goes to" wide>
						{(id) => (
							<TextBox
								id={id}
								name="url"
								value={address}
								onChange={(e) => setAddress(e.target.value)}
								placeholder="https://"
							/>
						)}
					</Field>
				)}
				<NameField
					{...draft.name}
					value={alias}
					onChange={setChosen}
					onShuffle={() => setChosen(newAlias())}
				/>
				<Options {...draft.options} />
				<ChatCard
					{...draft.chat}
					startsOpen={showCard}
					onSignIn={
						links.user
							? undefined
							: () =>
									onSignIn(
										target
											? [alias !== made && alias, target.url]
													.filter(Boolean)
													.join(" ")
											: "",
									)
					}
				/>
				<Tags
					// Another pasted address starts closed, or open when it has tags.
					key={typed?.url}
					url={target?.url}
					onChange={(url) =>
						typed ? setTagged({ from: typed.url, url }) : setAddress(url)
					}
				/>
				<Submit
					disabled={!!problem || !target || busy || loading}
					problem={problem || draft.refused}
					fix={namesake && { name: "Show it", run: () => onShow(namesake) }}
					hint={
						links.user
							? ""
							: `${draft.expires ? "" : "The link keeps working. "}To change it later, sign in or make a free account in this browser within ${GUEST_DAYS} days.`
					}
				>
					{busy ? "Creating…" : "Create and copy"}
				</Submit>
			</Form>
			{/* Under the form, or it would push the fields down while you fill them in. */}
			{!typed && shorter}
		</>
	);
}

export function CreateMany({
	urls,
	links,
	onDone,
	ref,
}: {
	urls: string[];
	links: Links;
	onDone: (made: Link[]) => void;
	ref?: Ref<CreateHandle>;
}) {
	const [busy, setBusy] = useState(false);
	const save = async () => {
		if (busy) {
			return;
		}
		setBusy(true);
		const made = await links.createMany(urls);
		setBusy(false);
		if (made) {
			onDone(made);
		}
	};
	useImperativeHandle(ref, () => ({ save, focus: () => undefined }));
	return (
		<>
			<ul className="w-full min-w-0">
				{urls.map((url, i) => (
					// oxlint-disable-next-line react/no-array-index-key -- the same address can be pasted twice
					<li key={i} className="flex h-[34px] items-center gap-2.5">
						<Favicon url={url} />
						<span className="truncate">{pretty(url)}</span>
					</li>
				))}
			</ul>
			<Button onClick={save} disabled={busy}>
				{busy ? "Creating…" : `Create and copy ${urls.length} links`}
			</Button>
		</>
	);
}

export function Edit({
	link,
	links,
	onDone,
}: {
	link: Link;
	links: Links;
	onDone: () => void;
}) {
	const [alias, setAlias] = useState(link.alias);
	const [address, setAddress] = useState(link.url);
	const form = useRef<HTMLFormElement>(null);
	useEffect(() => {
		form.current?.querySelector("input")?.focus({ preventScroll: true });
	}, []);

	const url = address === link.url ? link.url : asLink(readInput(address))?.url;
	const draft = useDraft({ links, link, alias, url, domain: link.domain });
	const { domain, password, expires, next, busy, loading } = draft;
	const problem = draft.nameProblem || (url ? "" : NOT_FULL) || draft.problem;

	const save = async () => {
		if (!url) {
			return;
		}
		const change: Omit<LinkChange, "id"> = {
			alias,
			url,
			domain,
			card: cardChange(draft.card, link.card),
		};
		if (expires && next !== link.fallback) {
			change.fallback = next;
		}
		if (password !== "") {
			change.password = password;
		}
		if (expires !== "keep" && (expires || link.expiresAt)) {
			change.expiresInHours = hoursOf(expires) || null;
		}
		const result = await draft.submit(() => links.update(link, change));
		if (result?.ok) {
			onDone();
		}
	};

	return (
		<>
			<Title host={domain ?? links.host}>{alias || "…"}</Title>
			<Form ref={form} onSave={save}>
				<Field
					label="Goes to"
					note="The short link and QR code stay the same"
					wide
				>
					{(id) => (
						<TextBox
							id={id}
							name="url"
							value={address}
							onChange={(e) => setAddress(e.target.value)}
						/>
					)}
				</Field>
				<NameField
					{...draft.name}
					link={link}
					value={alias}
					onChange={setAlias}
				/>
				<Options {...draft.options} />
				<ChatCard {...draft.chat} />
				<Tags url={url} onChange={setAddress} />
				<Submit
					disabled={!!problem || busy || loading}
					problem={problem || draft.refused}
					onCancel={onDone}
				>
					{busy ? "Saving…" : "Save changes"}
				</Submit>
			</Form>
		</>
	);
}
