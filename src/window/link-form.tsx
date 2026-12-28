import { ChevronDown, Shuffle } from "lucide-react";
import {
	type ComponentProps,
	type ReactNode,
	type Ref,
	useEffect,
	useId,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import { chatName, expiryText, pretty } from "@/links/format";
import {
	aliasProblem,
	asLink,
	DAY,
	HOUR,
	MAX_HOURS,
	newAlias,
	parseUrl,
	readInput,
	TAGS,
	type TypedLink,
	withTag,
} from "@/links/rules";
import type { Link, LinkChange, Links } from "@/links/use-links";
import { Button, IconButton } from "@/ui/button";
import { cn } from "@/ui/cn";
import { Favicon } from "@/ui/favicon";
import { Title } from "./title";

const BOX =
	"h-[42px] w-full rounded-xl bg-field px-3 text-[15px] outline-0 inset-ring inset-ring-line focus:inset-ring-2 focus:inset-ring-ink max-phone:h-11 max-phone:text-base";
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
		? (Date.parse(`${expires}T23:59:59`) - Date.now()) / HOUR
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

function Field({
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

const TextBox = (props: ComponentProps<"input">) => (
	<input
		autoComplete="off"
		autoCapitalize="off"
		spellCheck={false}
		data-1p-ignore
		{...props}
		className={cn(BOX, props.className)}
	/>
);

function NameField({
	host,
	value,
	onChange,
	onShuffle,
}: {
	host: string;
	value: string;
	onChange: (alias: string) => void;
	onShuffle?: () => void;
}) {
	return (
		<Field label="Name" wide>
			{(id) => (
				<div className="flex items-center rounded-xl bg-field pl-3 inset-ring inset-ring-line focus-within:inset-ring-2 focus-within:inset-ring-ink">
					<span className="flex-none text-[15px] text-dim max-phone:text-base">
						{host}/
					</span>
					<TextBox
						id={id}
						name="alias"
						value={value}
						onChange={(e) => onChange(e.target.value.trim())}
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
	link,
}: {
	password: string | null;
	setPassword: (password: string | null) => void;
	expires: string;
	setExpires: (expires: string) => void;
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
		<div className="col-span-full grid gap-3">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="flex min-h-8 items-center gap-1.5 justify-self-start text-dim hover:text-ink max-phone:min-h-11"
			>
				<ChevronDown
					size={16}
					className={cn("transition-transform", !open && "-rotate-90")}
				/>
				Campaign tags
			</button>
			{open && (
				<>
					<div className="grid grid-cols-3 gap-3 max-phone:grid-cols-1">
						{TAGS.map((tag) => (
							<Field key={tag} label={TAG_NAMES[tag][0]}>
								{(id) => (
									<TextBox
										id={id}
										value={params.get(tag) ?? ""}
										onChange={(e) =>
											onChange(withTag(url, tag, e.target.value))
										}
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
				</>
			)}
		</div>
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

const Submit = ({
	children,
	disabled,
	problem,
	hint,
	onCancel,
}: {
	children: ReactNode;
	disabled: boolean;
	problem: string;
	hint?: string;
	onCancel?: () => void;
}) => (
	<div className="col-span-full mt-1 flex items-center gap-3.5 max-phone:flex-wrap">
		<Button type="submit" disabled={disabled}>
			{children}
		</Button>
		{onCancel && (
			<Button look="quiet" onClick={onCancel}>
				Cancel
			</Button>
		)}
		<p role="status" className={problem ? "text-bad" : "text-dim"}>
			{problem || hint}
		</p>
	</div>
);

/** Why the form was refused. The message goes away as soon as `what`, its content, is different. */
function useRefused(what: string) {
	const [refused, setRefused] = useState({ message: "", what: "" });
	return [
		refused.what === what ? refused.message : "",
		(message: string) => setRefused({ message, what }),
	] as const;
}

const nameProblem = (alias: string, links: Link[], self?: Link) => {
	if (alias === self?.alias) {
		return "";
	}
	return links.some((l) => l.alias === alias)
		? `You already have a link called ${alias}`
		: aliasProblem(alias);
};

export type CreateHandle = {
	save: (more?: { expiresInHours: number }) => void;
	focus: (field: "alias" | "password") => void;
};

/** What was typed in the search field (`typed`), or an empty form with its own address field. */
export function Create({
	typed,
	name,
	links,
	onDone,
	ref,
}: {
	typed?: TypedLink;
	name?: string;
	links: Links;
	onDone: (link: Link) => void;
	ref?: Ref<CreateHandle>;
}) {
	const [made] = useState(newAlias);
	const [chosen, setChosen] = useState(name);
	const alias = chosen ?? ((typed?.kind === "url" && typed.alias) || made);
	const [address, setAddress] = useState("");
	const [password, setPassword] = useState<string | null>("");
	const [expires, setExpires] = useState("");
	const [busy, setBusy] = useState(false);
	const form = useRef<HTMLFormElement>(null);

	// With campaign tags, for as long as the address they were added to stays.
	const [tagged, setTagged] = useState({ from: "", url: "" });
	const given = typed ?? asLink(readInput(address));
	const target =
		typed && tagged.from === typed.url ? { ...typed, url: tagged.url } : given;
	const [refused, refuse] = useRefused(`${alias} ${target?.url} ${expires}`);
	const problem =
		nameProblem(alias, links.links) ||
		(address && !target ? "That is not a full link yet" : "") ||
		dateProblem(expires);

	const save = async (more?: { expiresInHours: number }) => {
		if (problem || !target || busy) {
			return;
		}
		// The day can end while the form is open.
		const late = dateProblem(expires);
		if (late) {
			refuse(late);
			return;
		}
		setBusy(true);
		const result = await links.create({
			url: target.url,
			alias,
			password: password || undefined,
			expiresInHours: hoursOf(expires) || undefined,
			...more,
		});
		setBusy(false);
		if (result.ok && result.link) {
			onDone(result.link);
		} else if (!result.ok) {
			refuse(result.message);
		}
	};
	useImperativeHandle(ref, () => ({
		save,
		focus: (field) =>
			form.current
				?.querySelector<HTMLInputElement>(`[name=${field}]`)
				?.focus({ preventScroll: true }),
	}));

	const short = links.short(alias).length;
	const shorter = target && short <= target.url.length * 0.7 && (
		<div className="tinted grid gap-1.5 text-dim">
			<div className="h-3 rounded-full bg-tint/30" />
			<div
				style={{
					width: `${Math.max(4, (short / target.url.length) * 100)}%`,
				}}
				className="h-3 rounded-full bg-sun"
			/>
			{target.url.length} characters down to {short}
		</div>
	);
	return (
		<>
			<header>
				<Title host={links.host}>{alias || "…"}</Title>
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
				{given?.kind === "phone" && given.guessed && (
					<p className="mt-1 text-dim">
						Not an Indian number? Start with + and the country code.
					</p>
				)}
			</header>
			{typed && shorter}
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
					host={links.host}
					value={alias}
					onChange={setChosen}
					onShuffle={() => setChosen(newAlias())}
				/>
				<Options {...{ password, setPassword, expires, setExpires }} />
				<Tags
					// Another pasted address starts closed, or open when it has tags.
					key={typed?.url}
					url={target?.url}
					onChange={(url) =>
						typed ? setTagged({ from: typed.url, url }) : setAddress(url)
					}
				/>
				<Submit
					disabled={!!problem || !target || busy}
					problem={problem || refused}
					hint={
						links.user
							? ""
							: "Create it now. To change it later, sign in on this browser within 7 days."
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
	onDone: (first: Link) => void;
	ref?: Ref<CreateHandle>;
}) {
	const [busy, setBusy] = useState(false);
	const save = async () => {
		if (busy) {
			return;
		}
		setBusy(true);
		const first = await links.createMany(urls);
		setBusy(false);
		if (first) {
			onDone(first);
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
	const [password, setPassword] = useState<string | null>("");
	const [expires, setExpires] = useState(link.expiresAt ? "keep" : "");
	const [busy, setBusy] = useState(false);
	const [refused, refuse] = useRefused(`${alias} ${address} ${expires}`);
	const form = useRef<HTMLFormElement>(null);
	useEffect(() => {
		form.current?.querySelector("input")?.focus({ preventScroll: true });
	}, []);

	const url = address === link.url ? link.url : asLink(readInput(address))?.url;
	const problem =
		nameProblem(alias, links.links, link) ||
		(url ? "" : "That is not a full link yet") ||
		dateProblem(expires);

	const save = async () => {
		if (!url) {
			return;
		}
		// The day can end while the form is open.
		const late = dateProblem(expires);
		if (late) {
			refuse(late);
			return;
		}
		setBusy(true);
		const change: Omit<LinkChange, "id"> = { alias, url };
		if (password !== "") {
			change.password = password;
		}
		if (expires !== "keep" && (expires || link.expiresAt)) {
			change.expiresInHours = hoursOf(expires) || null;
		}
		const result = await links.update(link, change);
		setBusy(false);
		if (result.ok) {
			onDone();
		} else {
			refuse(result.message);
		}
	};

	return (
		<>
			<Title host={links.host}>{alias || "…"}</Title>
			<Form ref={form} onSave={save}>
				<NameField host={links.host} value={alias} onChange={setAlias} />
				<Field label="Goes to" wide>
					{(id) => (
						<TextBox
							id={id}
							name="url"
							value={address}
							onChange={(e) => setAddress(e.target.value)}
						/>
					)}
				</Field>
				<Options {...{ password, setPassword, expires, setExpires, link }} />
				<Tags url={url} onChange={setAddress} />
				<Submit
					disabled={!!problem || busy}
					problem={problem || refused}
					onCancel={onDone}
				>
					{busy ? "Saving…" : "Save changes"}
				</Submit>
			</Form>
		</>
	);
}
