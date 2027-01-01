import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { dateText, plural, sum } from "@/links/format";
import type { Session } from "@/links/session";
import type { Links, User } from "@/links/use-links";
import {
	FRESH_MINUTES,
	isFresh,
	PASSWORD_HINT,
	passwordProblem,
	usernameProblem,
} from "@/server/username";
import { Avatar } from "@/ui/avatar";
import { Bars } from "@/ui/bars";
import { Button } from "@/ui/button";
import { toast } from "@/ui/toast";
import { Confirm } from "./confirm";
import { Submit } from "./link-form";
import { SecretField } from "./sign-in";
import { Fact, Title } from "./title";

/** A form under one of the ways to sign in. It opens below the end of the pane, so it comes into view by itself. */
function WayForm({
	name,
	doing,
	send,
	onDone,
	children,
}: {
	name: string;
	doing: string;
	/** Answers what is wrong, or "" when it worked. */
	send: () => Promise<string>;
	onDone: () => void;
	children: ReactNode;
}) {
	const [problem, setProblem] = useState("");
	const [busy, setBusy] = useState(false);
	const form = useRef<HTMLFormElement>(null);
	useEffect(() => {
		form.current?.scrollIntoView({ block: "center" });
		form.current
			?.querySelector<HTMLElement>("input:not([hidden])")
			?.focus({ preventScroll: true });
	}, []);
	const submit = async (e: FormEvent) => {
		e.preventDefault();
		if (busy) {
			return;
		}
		setBusy(true);
		const refused = await send();
		setBusy(false);
		setProblem(refused);
		if (!refused) {
			onDone();
		}
	};
	return (
		<form
			ref={form}
			onSubmit={submit}
			onChange={() => setProblem("")}
			className="grid gap-4 rounded-2xl bg-on p-4"
		>
			{children}
			<Submit disabled={busy} problem={problem} onCancel={onDone}>
				{busy ? doing : name}
			</Submit>
		</form>
	);
}

type FormProps = { user: User; session: Session; onDone: () => void };

/** Tells password managers which account this is. */
const KnownName = ({ user }: { user: User }) => (
	<input hidden readOnly autoComplete="username" value={user.username ?? ""} />
);

const CurrentPassword = (props: {
	value: string;
	onValue: (value: string) => void;
}) => (
	<SecretField
		label="Current password"
		name="current-password"
		type="password"
		autoComplete="current-password"
		{...props}
	/>
);

/** Adds a username and password, or changes the password. */
function PasswordForm({ user, session, onDone }: FormProps) {
	const [username, setUsername] = useState("");
	const [current, setCurrent] = useState("");
	const [password, setPassword] = useState("");
	const asksOld = user.password && !isFresh(user.signedInAt);
	const send = async () => {
		const wrong =
			(user.username ? "" : usernameProblem(username.trim())) ||
			passwordProblem(password);
		return (
			wrong ||
			(await session.savePassword({
				username: user.username ? undefined : username.trim(),
				current: asksOld ? current : undefined,
				password,
			}))
		);
	};
	return (
		<WayForm name="Save" doing="Saving…" send={send} onDone={onDone}>
			{user.username ? (
				<KnownName user={user} />
			) : (
				<SecretField
					label="Username"
					name="username"
					autoComplete="username"
					value={username}
					onValue={setUsername}
				/>
			)}
			{asksOld && <CurrentPassword value={current} onValue={setCurrent} />}
			<SecretField
				label={user.password ? "New password" : "Password"}
				name="new-password"
				type="password"
				autoComplete="new-password"
				placeholder={PASSWORD_HINT}
				value={password}
				onValue={setPassword}
			/>
			{asksOld && user.google && (
				<p className="text-dim">
					Forgot it?{" "}
					<button
						type="button"
						onClick={() => void session.withGoogle()}
						className="font-semibold text-ink underline underline-offset-3"
					>
						Sign in with Google again
					</button>
					, and you can set a new one without it for {FRESH_MINUTES} minutes.
				</p>
			)}
		</WayForm>
	);
}

/** Only for someone who signed in a while ago. Whoever connects Google can sign in from then on. */
function ConnectForm({ user, session, onDone }: FormProps) {
	const [password, setPassword] = useState("");
	const send = () =>
		session.connectGoogle({ username: user.username ?? "", password });
	return (
		<WayForm name="Connect" doing="Opening…" send={send} onDone={onDone}>
			<KnownName user={user} />
			<CurrentPassword value={password} onValue={setPassword} />
		</WayForm>
	);
}

const SMALL = "h-8 px-3.5 max-phone:h-11";

/** Google and a password both open the same account. */
function WaysIn({ user, session }: { user: User; session: Session }) {
	const [open, setOpen] = useState<"google" | "password" | null>(null);
	const isOld = !isFresh(user.signedInAt);
	const connect = async () => {
		if (isOld) {
			setOpen(open === "google" ? null : "google");
			return;
		}
		const problem = await session.connectGoogle();
		if (problem) {
			toast(problem);
		}
	};
	const props = { user, session, onDone: () => setOpen(null) };
	return (
		<section className="grid gap-2.5">
			<h3 className="text-dim">How you sign in</h3>
			<dl>
				<Fact name="Google">
					{user.google ? (
						"Connected"
					) : (
						<Button look="quiet" className={SMALL} onClick={connect}>
							Connect
						</Button>
					)}
				</Fact>
				<Fact
					name={
						user.username
							? `Username ${user.username}`
							: "Username and password"
					}
				>
					{isOld && !user.password ? (
						<Button
							look="quiet"
							className={SMALL}
							onClick={() => void session.withGoogle()}
						>
							Sign in again to add
						</Button>
					) : (
						<Button
							look="quiet"
							className={SMALL}
							aria-expanded={open === "password"}
							onClick={() => setOpen(open === "password" ? null : "password")}
						>
							{user.password ? "Change password" : "Add"}
						</Button>
					)}
				</Fact>
			</dl>
			{open === "google" && <ConnectForm {...props} />}
			{open === "password" && <PasswordForm {...props} />}
			{!user.google && (
				<p className="text-dim">
					If you forget your password, Teensy can’t reset it. Connect Google, so
					you can still sign in.
				</p>
			)}
		</section>
	);
}

export function Account({
	user,
	links: { links, timeZone, hasUsernames },
	session,
}: {
	user: User;
	links: Links;
	session: Session;
}) {
	const [asking, setAsking] = useState(false);
	const days = Array.from({ length: 30 }, (_, i) =>
		links.reduce((n, l) => n + (l.days[i] ?? 0), 0),
	);
	return (
		<>
			<header className="flex items-center gap-4">
				<Avatar user={user} className="size-14 text-[22px]" />
				<div>
					<Title>{user.name}</Title>
					<p className="mt-0.5 text-dim">{user.handle}</p>
				</div>
			</header>
			<Bars days={days} timeZone={timeZone} />
			<dl>
				<Fact name="Links">{links.length}</Fact>
				<Fact name="Opened in total">
					{plural(sum(links.map((l) => l.total)), "time")}
				</Fact>
				<Fact name="Member since">{dateText(user.since, timeZone)}</Fact>
			</dl>
			{hasUsernames && <WaysIn user={user} session={session} />}
			{asking ? (
				<Confirm
					name="Delete everything"
					doing="Deleting…"
					onConfirm={session.deleteAccount}
					keep="Keep my account"
					onKeep={() => setAsking(false)}
				>
					This deletes your account and all {links.length} links. They stop
					working at once, and this can’t be undone.
				</Confirm>
			) : (
				<div className="flex gap-3.5">
					<Button look="quiet" onClick={session.signOut}>
						Sign out
					</Button>
					<Button look="quiet" onClick={() => setAsking(true)}>
						Delete account
					</Button>
				</div>
			)}
		</>
	);
}
