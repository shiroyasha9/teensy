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
	newAlias,
	readInput,
	type TypedLink,
} from "@/links/rules";
import type { Link, LinkChange, Links } from "@/links/use-links";
import { Button } from "@/ui/button";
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
] as const;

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
}: {
	host: string;
	value: string;
	onChange: (alias: string) => void;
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
						placeholder={isSet ? "Set. Type to replace" : "None"}
					/>
				)}
			</Field>
			<Field label="Expires">
				{(id) => (
					<select
						id={id}
						value={expires}
						onChange={(e) => setExpires(e.target.value)}
						className={BOX}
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
				)}
			</Field>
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
}: {
	children: ReactNode;
	disabled: boolean;
	problem: string;
	hint?: string;
}) => (
	<div className="col-span-full mt-1 flex items-center gap-3.5">
		<Button type="submit" disabled={disabled}>
			{children}
		</Button>
		<p role="status" className={problem ? "text-bad" : "text-dim"}>
			{problem || hint}
		</p>
	</div>
);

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
	const [refused, setRefused] = useState({ message: "", what: "" });
	const form = useRef<HTMLFormElement>(null);

	const target = typed ?? asLink(readInput(address));
	// What the server refused, so that its message goes away when either changes.
	const what = `${alias} ${target?.url}`;
	const problem =
		nameProblem(alias, links.links) ||
		(address && !target ? "That is not a full link yet" : "");

	const save = async (more?: { expiresInHours: number }) => {
		if (problem || !target || busy) {
			return;
		}
		setBusy(true);
		const result = await links.create({
			url: target.url,
			alias,
			password: password || undefined,
			expiresInHours: Number(expires) || undefined,
			...more,
		});
		setBusy(false);
		if (result.ok && result.link) {
			onDone(result.link);
		} else if (!result.ok) {
			setRefused({ message: result.message, what });
		}
	};
	useImperativeHandle(ref, () => ({
		save,
		focus: (field) =>
			form.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus(),
	}));

	const short = links.short(alias).length;
	const shorter = target && short < target.url.length && (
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
					onChange={(next) => {
						setChosen(next);
					}}
				/>
				<Options {...{ password, setPassword, expires, setExpires }} />
				<Submit
					disabled={!!problem || !target || busy}
					problem={problem || (refused.what === what ? refused.message : "")}
					hint={links.user ? "" : "To change it later, sign in first."}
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
	onDone: () => void;
	ref?: Ref<CreateHandle>;
}) {
	const [busy, setBusy] = useState(false);
	const save = async () => {
		if (busy) {
			return;
		}
		setBusy(true);
		const done = await links.createMany(urls);
		setBusy(false);
		if (done) {
			onDone();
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
				{busy ? "Creating…" : `Create ${urls.length} links`}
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
	const [refused, setRefused] = useState("");
	const form = useRef<HTMLFormElement>(null);
	useEffect(() => {
		form.current?.querySelector("input")?.focus();
	}, []);

	const url = address === link.url ? link.url : asLink(readInput(address))?.url;
	const problem =
		nameProblem(alias, links.links, link) ||
		(url ? "" : "That is not a link yet");

	const save = async () => {
		if (!url) {
			return;
		}
		setBusy(true);
		const change: Omit<LinkChange, "id"> = { alias, url };
		if (password !== "") {
			change.password = password;
		}
		if (expires !== "keep" && (expires || link.expiresAt)) {
			change.expiresInHours = Number(expires) || null;
		}
		const result = await links.update(link, change);
		setBusy(false);
		if (result.ok) {
			onDone();
		} else {
			setRefused(result.message);
		}
	};

	return (
		<Form ref={form} onSave={save}>
			<NameField
				host={links.host}
				value={alias}
				onChange={(next) => {
					setAlias(next);
					setRefused("");
				}}
			/>
			<Field label="Goes to" wide>
				{(id) => (
					<TextBox
						id={id}
						name="url"
						value={address}
						onChange={(e) => {
							setAddress(e.target.value);
							setRefused("");
						}}
					/>
				)}
			</Field>
			<Options {...{ password, setPassword, expires, setExpires, link }} />
			<Submit disabled={!!problem || busy} problem={problem || refused}>
				{busy ? "Saving…" : "Save changes"}
			</Submit>
		</Form>
	);
}
