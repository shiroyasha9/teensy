import { type ComponentProps, type FormEvent, useState } from "react";
import type { Session } from "@/links/session";
import {
	FRESH_MINUTES,
	LONGEST_PASSWORD,
	PASSWORD_HINT,
	passwordProblem,
	usernameProblem,
} from "@/server/username";
import { Button } from "@/ui/button";
import { Field, TextBox } from "./text-box";
import { Title } from "./title";
import { GoogleMark } from "./welcome";

/** A field that password managers may fill in. */
export const SecretField = ({
	label,
	onValue,
	...props
}: ComponentProps<"input"> & {
	label: string;
	onValue: (value: string) => void;
}) => (
	<Field label={label}>
		{(id) => (
			<TextBox
				id={id}
				data-1p-ignore={undefined}
				maxLength={LONGEST_PASSWORD}
				required
				onChange={(e) => onValue(e.target.value)}
				{...props}
			/>
		)}
	</Field>
);

/** For someone new (`joining`) and for someone who comes back. */
const JOIN = "It’s free. Links you made in this browser move into it.";
const SIGN_IN = "Sign in to see and change your links.";

export function SignIn({
	joining,
	why,
	kept,
	usernames,
	busy,
	session,
	onGoogle,
	onSwitch,
}: {
	joining: boolean;
	/** What they wanted, when that needs an account. */
	why?: string;
	/** What they had pasted comes back afterwards. */
	kept?: boolean;
	/** Off on the live site, where Google is the only way in. */
	usernames: boolean;
	busy: boolean;
	session: Session;
	onGoogle: () => void;
	/** Shows the other of the two. */
	onSwitch: () => void;
}) {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [problem, setProblem] = useState("");
	const [sending, setSending] = useState(false);
	const send = async (e: FormEvent) => {
		e.preventDefault();
		const entry = { username: username.trim(), password };
		const wrong = joining
			? usernameProblem(entry.username) || passwordProblem(password)
			: "";
		if (wrong || sending) {
			setProblem(wrong);
			return;
		}
		setSending(true);
		setProblem(await session[joining ? "signUp" : "signIn"](entry));
		setSending(false);
	};
	const verb = joining ? "Create account" : "Sign in";
	return (
		<>
			<header>
				<Title>{joining ? "Create an account" : "Sign in"}</Title>
				<p className="mt-2 text-dim">
					{why ?? (joining ? JOIN : SIGN_IN)}
					{kept && " What you pasted is still here afterwards."}
					{!usernames && " New here? Signing in creates your account."}
				</p>
			</header>
			<Button
				onClick={onGoogle}
				disabled={busy}
				className="w-full justify-center"
			>
				<GoogleMark />
				{busy ? "Waiting for Google…" : "Continue with Google"}
			</Button>
			{usernames && (
				<>
					<p className="flex items-center gap-3 text-dim before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
						or
					</p>
					<form
						onSubmit={send}
						onChange={() => setProblem("")}
						className="grid gap-4"
					>
						<SecretField
							label="Username"
							name="username"
							autoComplete="username"
							data-first
							value={username}
							onValue={setUsername}
						/>
						<SecretField
							label="Password"
							name="password"
							type="password"
							autoComplete={joining ? "new-password" : "current-password"}
							placeholder={joining ? PASSWORD_HINT : undefined}
							value={password}
							onValue={setPassword}
						/>
						<div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
							<Button type="submit" look="quiet" disabled={sending}>
								{sending ? "One moment…" : verb}
							</Button>
							<p role="status" className="flex-1 text-bad">
								{problem}
							</p>
						</div>
					</form>
					<p className="text-dim">
						{joining
							? "If you forget your password, Teensy can’t reset it. To be safe, connect Google in your account afterwards."
							: `Forgot your password? If you connected Google, sign in with it, then set a new password in your account within ${FRESH_MINUTES} minutes.`}
					</p>
					<p>
						{joining ? "Have an account already?" : "New here?"}{" "}
						<button
							type="button"
							onClick={onSwitch}
							className="min-h-8 font-semibold underline underline-offset-3 max-phone:min-h-11"
						>
							{joining ? "Sign in" : "Create an account"}
						</button>
					</p>
				</>
			)}
		</>
	);
}
