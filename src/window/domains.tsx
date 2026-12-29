import { useNavigate, useSearch } from "@tanstack/react-router";
import { Check, ChevronDown, Copy } from "lucide-react";
import { type FormEvent, useState } from "react";
import {
	type DnsRecord,
	type FoundRecord,
	type OwnDomain,
	recordsFor,
} from "@/domains/rules";
import { useDomains } from "@/domains/use-domains";
import { plural } from "@/links/format";
import { asLink, readInput } from "@/links/rules";
import type { Links } from "@/links/use-links";
import { Button, IconButton } from "@/ui/button";
import { cn } from "@/ui/cn";
import { copyAndTell } from "@/ui/copy-text";
import { toast } from "@/ui/toast";
import { Confirm } from "./confirm";
import { NOT_FULL } from "./link-form";
import { Field, TextBox } from "./text-box";
import { Title } from "./title";
import { IN_PLACE } from "./use-address";

type Actions = ReturnType<typeof useDomains>;

const Value = ({ text }: { text: string }) => (
	<span className="flex min-w-0 items-center gap-1">
		<code className="min-w-0 font-sans font-medium wrap-anywhere">{text}</code>
		<IconButton
			aria-label={`Copy ${text}`}
			title="Copy"
			onClick={() => copyAndTell(text, "Copied")}
		>
			<Copy size={14} strokeWidth={1.8} />
		</IconButton>
	</span>
);

const Record = ({
	type,
	name,
	value,
	found,
}: DnsRecord & { found?: boolean }) => (
	<li className="grid grid-cols-[auto_1fr] items-center gap-x-4 border-b border-line py-2.5 last:border-0">
		<span className="text-dim">Type</span>
		<span className="flex min-h-8 items-center justify-between gap-3 font-medium">
			{type}
			{found !== undefined && (
				<span
					className={cn(
						"flex items-center gap-1.5 text-[13px]",
						found ? "text-ink" : "text-warn",
					)}
				>
					{found && <Check size={14} strokeWidth={2.4} />}
					{found ? "Found" : "Not found yet"}
				</span>
			)}
		</span>
		<span className="text-dim">Name</span>
		<Value text={name} />
		<span className="text-dim">Value</span>
		<Value text={value} />
	</li>
);

/** The records to add, until all of them were found. */
function Setup({
	domain,
	domains,
	removing,
	onRemove,
}: {
	domain: OwnDomain;
	domains: Actions;
	removing: boolean;
	onRemove: () => void;
}) {
	const [records, setRecords] = useState<(DnsRecord | FoundRecord)[]>(() =>
		recordsFor(domain),
	);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const check = async () => {
		setBusy(true);
		const result = await domains.check(domain.id);
		setBusy(false);
		if (!result.ok) {
			setMessage(result.message);
			return;
		}
		setRecords(result.value.records);
		if (result.value.domain.verified) {
			toast(`${domain.name} is ready`);
		} else {
			setMessage("A new record can take from a minute to a few hours to show.");
		}
	};
	return (
		<>
			<p>
				Add these records where you bought the domain. The page there is often
				called DNS.
			</p>
			<ul className="rounded-xl bg-field px-3.5 inset-ring inset-ring-line">
				{records.map((record) => (
					<Record key={record.type + record.name} {...record} />
				))}
			</ul>
			<div className="flex flex-wrap items-center gap-2.5">
				<Button onClick={check} disabled={busy}>
					{busy ? "Checking…" : "Check now"}
				</Button>
				<Button look="quiet" disabled={removing} onClick={onRemove}>
					{removing ? "Removing…" : "Remove"}
				</Button>
				<p role="status" className="w-full text-dim empty:hidden">
					{message}
				</p>
			</div>
		</>
	);
}

/** Where the bare domain goes, and the way to give it up. */
function Settings({
	domain,
	domains,
	onRemove,
}: {
	domain: OwnDomain;
	domains: Actions;
	onRemove: () => void;
}) {
	const [address, setAddress] = useState(domain.homeUrl ?? "");
	const [busy, setBusy] = useState(false);
	const url = asLink(readInput(address))?.url ?? null;
	const problem = address.trim() && !url ? NOT_FULL : "";
	const save = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		const result = await domains.setHome(domain.id, url);
		setBusy(false);
		toast(result.ok ? `Saved ${domain.name}` : result.message);
	};
	return (
		<>
			<form onSubmit={save}>
				<Field label={`${domain.name} itself opens`}>
					{(id) => (
						<div className="flex gap-2">
							<TextBox
								id={id}
								value={address}
								onChange={(e) => setAddress(e.target.value)}
								placeholder="Teensy, or paste your website"
							/>
							<Button
								type="submit"
								look="quiet"
								disabled={busy || !!problem || url === domain.homeUrl}
								className="disabled:opacity-45"
							>
								{busy ? "Saving…" : "Save"}
							</Button>
						</div>
					)}
				</Field>
				<p role="status" className="mt-2 text-bad empty:hidden">
					{problem}
				</p>
			</form>
			<Button look="quiet" onClick={onRemove}>
				Remove domain
			</Button>
		</>
	);
}

function Domain({
	domain,
	domains,
	inUse,
	open,
	onToggle,
}: {
	domain: OwnDomain;
	domains: Actions;
	/** How many links are on it. */
	inUse: number;
	open: boolean;
	onToggle: () => void;
}) {
	const [asking, setAsking] = useState(false);
	const [removing, setRemoving] = useState(false);
	const remove = async () => {
		setRemoving(true);
		const result = await domains.remove(domain);
		setRemoving(false);
		toast(result.ok ? `Removed ${domain.name}` : result.message);
	};
	return (
		<li className="rounded-2xl bg-on">
			<button
				type="button"
				aria-expanded={open}
				onClick={onToggle}
				className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left"
			>
				<b className="min-w-0 flex-1 truncate font-semibold">{domain.name}</b>
				<span className={domain.verified ? "text-dim" : "text-warn"}>
					{domain.verified ? plural(inUse, "link") : "Not connected yet"}
				</span>
				<ChevronDown
					size={16}
					className={cn(
						"flex-none text-dim transition-transform",
						!open && "-rotate-90",
					)}
				/>
			</button>
			{open && (
				<div className="grid grid-cols-1 gap-4 px-4 pb-4">
					{asking ? (
						<Confirm
							name={inUse ? "Remove domain and links" : "Remove domain"}
							doing="Removing…"
							onConfirm={remove}
							keep="Keep it"
							onKeep={() => setAsking(false)}
						>
							{inUse
								? `This also deletes the ${plural(inUse, "link")} on ${domain.name}. They stop working at once, and this can’t be undone.`
								: `After this, Teensy no longer opens ${domain.name}.`}
						</Confirm>
					) : domain.verified ? (
						<Settings
							domain={domain}
							domains={domains}
							onRemove={() => setAsking(true)}
						/>
					) : (
						<Setup
							domain={domain}
							domains={domains}
							removing={removing}
							onRemove={() => (inUse ? setAsking(true) : void remove())}
						/>
					)}
				</div>
			)}
		</li>
	);
}

export function Domains({ links }: { links: Links }) {
	const domains = useDomains();
	const [typed, setTyped] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const navigate = useNavigate();
	const { open } = useSearch({ strict: false });
	const shown = open ?? links.domains.find((d) => !d.verified)?.name;
	/** Shows the settings of one domain, or of none. */
	const setOpen = (name: string) =>
		navigate({
			to: "/domains",
			search: { open: name },
			...IN_PLACE,
		});
	const add = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		const result = await domains.add(typed);
		setBusy(false);
		setMessage(result.ok ? "" : result.message);
		if (result.ok) {
			setTyped("");
			void setOpen(result.value.name);
		}
	};
	return (
		<>
			<header>
				<Title>Your own domains</Title>
				<p className="mt-2 text-dim">
					Make short links on an address that is yours, such as
					go.example.com/sale.
				</p>
			</header>
			{links.domains.length > 0 && (
				<ul className="grid grid-cols-1 gap-2.5">
					{links.domains.map((domain) => (
						<Domain
							// Its settings start afresh once it is connected.
							key={`${domain.id}${domain.verified}`}
							domain={domain}
							domains={domains}
							inUse={links.links.filter((l) => l.domain === domain.name).length}
							open={shown === domain.name}
							onToggle={() => setOpen(shown === domain.name ? "" : domain.name)}
						/>
					))}
				</ul>
			)}
			<form onSubmit={add}>
				<div className="flex gap-2">
					<TextBox
						aria-label="Domain"
						value={typed}
						onChange={(e) => {
							setTyped(e.target.value);
							setMessage("");
						}}
						placeholder="go.example.com"
						inputMode="url"
					/>
					<Button type="submit" disabled={!typed.trim() || busy}>
						{busy ? "Adding…" : "Add domain"}
					</Button>
				</div>
				<p role="status" className="mt-2 text-bad empty:hidden">
					{message}
				</p>
			</form>
		</>
	);
}
