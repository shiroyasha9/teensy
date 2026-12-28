import { useState } from "react";
import { dateText, plural, sum } from "@/links/format";
import type { Links, User } from "@/links/use-links";
import { Bars } from "@/ui/bars";
import { Button } from "@/ui/button";
import { Fact, Title } from "./title";

export function Account({
	user,
	links: { links, timeZone },
	onSignOut,
	onDelete,
}: {
	user: User;
	links: Links;
	onSignOut: () => void;
	onDelete: () => Promise<void>;
}) {
	const [asking, setAsking] = useState(false);
	const [busy, setBusy] = useState(false);
	const days = Array.from({ length: 30 }, (_, i) =>
		links.reduce((n, l) => n + (l.days[i] ?? 0), 0),
	);
	return (
		<>
			<header className="flex items-center gap-4">
				<span className="grid size-14 flex-none place-items-center rounded-full bg-on text-[22px] font-semibold">
					{user.name[0]}
				</span>
				<div>
					<Title>{user.name}</Title>
					<p className="mt-0.5 text-dim">{user.email}</p>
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
			{asking ? (
				<div className="flex flex-wrap gap-2.5">
					<p className="w-full">
						This deletes your account and all {links.length} links. They stop
						working at once, and this can’t be undone.
					</p>
					<Button
						look="danger"
						disabled={busy}
						onClick={async () => {
							setBusy(true);
							await onDelete();
							setBusy(false);
						}}
					>
						{busy ? "Deleting…" : "Delete everything"}
					</Button>
					<Button look="quiet" onClick={() => setAsking(false)}>
						Keep my account
					</Button>
				</div>
			) : (
				<div className="flex gap-3.5">
					<Button look="quiet" onClick={onSignOut}>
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
