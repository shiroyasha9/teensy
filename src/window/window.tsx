import { useNavigate } from "@tanstack/react-router";
import {
	ArrowUpRight,
	ChevronLeft,
	Copy,
	Download,
	Keyboard,
	LogOut,
	Palette,
	Pencil,
	Trash2,
	User as UserIcon,
	X,
} from "lucide-react";
import {
	type ReactNode,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import { LATEST, releaseLink } from "@/blog/latest";
import { Reader } from "@/blog/reader";
import { ReleaseList } from "@/blog/release-list";
import { releases } from "@/blog/releases";
import {
	byUse,
	chatName,
	plural,
	pretty,
	searchLinks,
	site,
} from "@/links/format";
import { asLink, readInput } from "@/links/rules";
import { useSession } from "@/links/session";
import { type Link, useLinks } from "@/links/use-links";
import { Glass } from "@/look/glass";
import { useLook } from "@/look/look-provider";
import { Snow } from "@/look/snow";
import { Avatar } from "@/ui/avatar";
import { Button, IconButton, PRESS } from "@/ui/button";
import { confetti } from "@/ui/confetti";
import { Hand } from "@/ui/hand";
import { Keys } from "@/ui/keys";
import { undoLast } from "@/ui/toast";
import { isPhone, usePhone } from "@/ui/use-phone";
import { Wordmark } from "@/ui/wordmark";
import { About, Footer } from "./about";
import { Account } from "./account";
import { Appearance } from "./appearance";
import { commandsFor, createAll, type Filter, matches, WAYS } from "./commands";
import { Detail } from "./detail";
import { Create, type CreateHandle, CreateMany, Edit } from "./link-form";
import { Menu, type MenuAction } from "./menu";
import {
	type ActionItem,
	type Item,
	type LinkItem,
	type Pane,
	Rows,
	runsOnClick,
	Tiles,
} from "./rows";
import { GoogleMark, Shortcuts, SignedOut, Text } from "./texts";
import { Title } from "./title";

const TILES = 8;
// More rows than this make typing slow, and nobody reads them.
const MOST_FOUND = 100;

const asItem = (link: Link): LinkItem => ({
	key: `link:${link.id}`,
	kind: "link",
	link,
});

/** Google sign-in leaves the page, and what was typed has to survive that. */
const draftText = {
	save(text: string) {
		try {
			sessionStorage.setItem("draft", text);
		} catch {
			// The browser blocks storage. The text is lost, the sign-in still works.
		}
	},
	take() {
		try {
			const text = sessionStorage.getItem("draft");
			sessionStorage.removeItem("draft");
			return text;
		} catch {
			return null;
		}
	},
};

const isField = (target: EventTarget | null) =>
	target instanceof HTMLElement &&
	/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

/** The whole app: one field that finds, creates and runs, a list under it, and the selected thing on the right. */
export function Window({
	claim,
	notes,
	children,
}: {
	claim?: string;
	/** Set while the address is one of the release notes. Without a version it is the list of them. */
	notes: { version?: string } | null;
	/** The release note at this address. */
	children: ReactNode;
}) {
	const navigate = useNavigate();
	const links = useLinks();
	const { user } = links;
	const session = useSession(links.google);
	const { look, change: changeLook } = useLook();
	const phone = usePhone();

	// Tiles keep their place while you use them.
	const [pins] = useState(() =>
		byUse(links.links)
			.slice(0, TILES * 2)
			.map((l) => l.id),
	);
	const [text, setText] = useState("");
	// Counts pastes over the whole text: those start a new form, typing keeps it.
	const [draft, setDraft] = useState(0);
	const [filter, setFilter] = useState<Filter | null>(null);
	const [selectedKey, setSelectedKey] = useState(claim ? "command:new" : "");
	const [editing, setEditing] = useState(false);
	const [inPane, setInPane] = useState(!!claim);
	const [large, setLarge] = useState(false);
	const [menu, setMenu] = useState<"account" | "actions" | null>(null);
	const [signingIn, setSigningIn] = useState(false);
	const [pinch, setPinch] = useState(false);
	const input = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const pane = useRef<HTMLElement>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const form = useRef<CreateHandle>(null);

	const focusInput = () => input.current?.focus({ preventScroll: true });
	const clear = () => {
		setText("");
		setFilter(null);
		setEditing(false);
	};
	const type = (value: string) => {
		if (notes) {
			void navigate({ to: "/" });
		}
		setText(value);
		setSelectedKey("");
		setEditing(false);
		setInPane(false);
	};
	const reset = () => {
		type("");
		setFilter(null);
	};
	const home = () => {
		reset();
		focusInput();
	};
	const show = (id: string) => {
		reset();
		setSelectedKey(`command:${id}`);
		setInPane(true);
	};
	const enterPane = () => {
		setInPane(true);
		setTimeout(() =>
			pane.current
				?.querySelector<HTMLElement>("input, button:not([data-back])")
				?.focus(),
		);
	};
	const paneActions: Pane = {
		enter: enterPane,
		focus: (field) => {
			setInPane(true);
			setTimeout(() => form.current?.focus(field));
		},
		save: (more) => {
			// On a phone the form, and what is wrong in it, is on the other screen.
			setInPane(true);
			if (form.current) {
				form.current.save(more);
			} else {
				setTimeout(() => form.current?.save(more));
			}
		},
	};

	const readNote = (version?: string) =>
		version
			? navigate({
					...releaseLink(version),
					// The arrow keys would fill the history otherwise.
					replace: !!notes && !phone,
				})
			: navigate({ to: "/blogs", replace: true });

	const typed = readInput(text);
	const making = asLink(typed);
	const signIn = async () => {
		setSigningIn(true);
		// Not the words that found this command.
		draftText.save(making || typed.kind === "many" ? text : "");
		await session.signIn(claim).catch(() => null);
		setSigningIn(false);
	};
	const words = text.trim();
	const onlyCommands = words.startsWith("/");
	const all = links.links;

	const commands = commandsFor({
		user,
		links: all,
		phone,
		dark: look.theme === "dark",
		signIn,
		signOut: session.signOut,
		changeLook,
		show: () => setInPane(true),
		filterBy: (next) => {
			reset();
			setFilter(next);
		},
	});

	const pinned = pins
		.map((id) => all.find((l) => l.id === id))
		.filter((l) => l !== undefined)
		.slice(0, TILES);
	const address = notes && (notes.version ?? "all");
	const [seenAddress, setSeenAddress] = useState(address);
	if (address !== seenAddress) {
		setSeenAddress(address);
		if (address) {
			clear();
		}
	}
	// Typing leaves the release notes, before the address has followed.
	const reading = notes && !text && !filter;
	if (large && !reading) {
		setLarge(false);
	}
	const tiles =
		user && !reading && typed.kind === "empty" && !filter
			? pinned.map(asItem)
			: [];

	const sections = ((): [string, (LinkItem | ActionItem)[]][] => {
		if (reading) {
			return [];
		}
		if (making) {
			const same = (l: Link) => l.url === making.url;
			const near = all
				.filter((l) => same(l) || site(l.url) === site(making.url))
				.sort((a, b) => Number(same(b)) - Number(same(a)))
				.slice(0, 5);
			return [
				[making.kind === "phone" ? chatName(making.number) : "New link", WAYS],
				[
					near[0] && same(near[0])
						? "You already have a link to this page"
						: `Your links to ${site(making.url)}`,
					near.map(asItem),
				],
			];
		}
		if (typed.kind === "many") {
			return [["New links", [createAll(typed.urls.length)]]];
		}
		if (typed.kind === "refused") {
			return [];
		}
		if (filter) {
			const found = searchLinks(byUse(all.filter(filter.test)), text);
			return [[filter.name, found.map(asItem)]];
		}
		if (words) {
			const part = words.replace(/^\//, "").toLowerCase();
			return [
				[
					"Links",
					onlyCommands
						? []
						: searchLinks(byUse(all), text).slice(0, MOST_FOUND).map(asItem),
				],
				["Commands", commands.filter((c) => matches(c, part))],
			];
		}
		const rest = all.filter((l) => !(user && pinned.includes(l))).map(asItem);
		return user
			? [
					[tiles.length ? "Everything else" : "Your links", rest],
					["Commands", commands],
				]
			: [
					["Commands", commands],
					["Made just now", rest],
				];
	})().filter(([, items]) => items.length > 0);

	const items: Item[] = reading
		? releases.map((release) => ({
				key: `release:${release.version}`,
				kind: "release",
				release,
				verb: "Full screen",
			}))
		: [...tiles, ...sections.flatMap(([, x]) => x)];
	const openKey = reading ? `release:${notes.version ?? LATEST}` : selectedKey;
	const at = Math.max(
		0,
		items.findIndex((x) => x.key === openKey),
	);
	const item = items[at];
	const link = item?.kind === "link" ? item.link : null;

	const pick = (next: Item | undefined) => {
		if (next?.kind === "release") {
			void readNote(next.release.version);
		} else if (next) {
			setSelectedKey(next.key);
			setEditing(false);
		}
	};
	const run = (next: Item) => {
		if (next.kind === "release") {
			setLarge(!phone);
			return;
		}
		setSelectedKey(next.key);
		if (next.kind === "link") {
			links.open(next.link);
		} else {
			next.run(paneActions);
		}
	};
	const click = (next: Item) => {
		pick(next);
		if (runsOnClick(next)) {
			next.run(paneActions);
		} else if (phone) {
			setInPane(true);
		}
	};
	const edit = () => {
		setEditing(true);
		setInPane(true);
	};
	const remove = (target: Link) => {
		links.remove(target);
		setSelectedKey((items[at + 1] ?? items[at - 1])?.key ?? "");
		setEditing(false);
		setInPane(false);
	};
	const party = () => {
		setPinch(true);
		setTimeout(() => setPinch(false), 400);
		if (pane.current) {
			confetti(isPhone() ? document.body : pane.current);
		}
	};
	const created = (made: Link) => {
		reset();
		setSelectedKey(`link:${made.id}`);
		if (phone) {
			setInPane(true);
		} else {
			focusInput();
		}
		party();
	};

	const actions: MenuAction[] = link
		? [
				{
					icon: ArrowUpRight,
					name: "Open",
					keys: "↵",
					run: () => links.open(link),
				},
				{
					icon: Copy,
					name: "Copy short link",
					keys: "⌘ C",
					key: "c",
					run: () => links.copy(link.alias),
				},
				{
					icon: Download,
					name: "Download QR code",
					run: () => links.saveQr(link.alias),
				},
				...(user
					? [
							{ icon: Pencil, name: "Edit", keys: "⌘ E", key: "e", run: edit },
							{
								icon: Trash2,
								name: "Delete",
								keys: "⌘ ⌫",
								key: "Backspace",
								bad: true,
								run: () => remove(link),
							},
						]
					: []),
			]
		: [];
	const accountActions: MenuAction[] = [
		{ icon: UserIcon, name: "Account", run: () => show("account") },
		{ icon: Palette, name: "Appearance", run: () => show("look") },
		...(phone
			? []
			: [
					{
						icon: Keyboard,
						name: "Keyboard shortcuts",
						run: () => show("keys"),
					},
				]),
		{ icon: LogOut, name: "Sign out", run: session.signOut },
	];

	const menus = {
		account: {
			title: user?.name,
			detail: user?.email,
			actions: accountActions,
		},
		actions: { title: link ? links.short(link.alias) : undefined, actions },
	};

	const moveTo = (index: number) => pick(items[index]);
	const onArrow = (key: string) => {
		const count = tiles.length;
		const grid = list.current?.querySelector("[data-tiles]");
		const columns = grid
			? getComputedStyle(grid).gridTemplateColumns.split(" ").length
			: 1;
		if (key === "ArrowDown") {
			moveTo(at < count ? Math.min(at + columns, count) : at + 1);
		} else if (at > count || count === 0) {
			moveTo(at - 1);
		} else if (at === count) {
			moveTo(count - 1 - ((count - 1) % columns));
		} else if (at >= columns) {
			moveTo(at - columns);
		}
	};
	const closeMenu = () => {
		setMenu(null);
		if (!phone) {
			focusInput();
		}
	};
	const onKey = useEffectEvent((e: KeyboardEvent) => {
		if (large) {
			return;
		}
		const cmd = e.metaKey || e.ctrlKey;
		const inInput = e.target === input.current;
		const take = (action: () => void) => {
			e.preventDefault();
			action();
		};
		if (cmd && e.key === "k") {
			return take(() =>
				setMenu(menu === "actions" || !actions.length ? null : "actions"),
			);
		}
		const action = cmd && actions.find((a) => a.key === e.key);
		const canRun =
			action &&
			!e.repeat &&
			(e.key !== "Backspace" || !(e.target as HTMLInputElement).value) &&
			(e.key !== "c" || !String(getSelection()));
		if (menu) {
			if (e.key === "Escape") {
				take(closeMenu);
			} else if (menu === "actions" && canRun) {
				take(() => {
					closeMenu();
					action.run();
				});
			}
			return;
		}
		if (e.key === "Escape") {
			// Closes the list of a select, and must not close the form with it.
			if (e.target instanceof HTMLSelectElement) {
				return;
			}
			if (editing || (isField(e.target) && !inInput)) {
				setEditing(false);
				focusInput();
			} else {
				home();
			}
			return;
		}
		if (isField(e.target) && !inInput) {
			return;
		}
		if (cmd && e.key === "z" && !text) {
			if (undoLast()) {
				e.preventDefault();
			}
			return;
		}
		if (e.key === "?" && !text && !phone) {
			return take(() => show("keys"));
		}
		if (e.key === "Backspace" && !text && filter && !cmd) {
			return setFilter(null);
		}
		const tile =
			e.altKey && tiles[Number(e.code.match(/^Digit(\d)$/)?.[1]) - 1];
		if (tile) {
			return take(() => run(tile));
		}
		if (!item) {
			return;
		}
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			return take(() => onArrow(e.key));
		}
		if (/^Arrow(Left|Right)$/.test(e.key) && at < tiles.length && !cmd) {
			const next = at + (e.key === "ArrowRight" ? 1 : -1);
			return take(() => next < tiles.length && moveTo(next));
		}
		if (
			e.key === "Enter" &&
			!(e.target instanceof HTMLElement && e.target.closest("button, a"))
		) {
			return take(() => run(item));
		}
		if (!cmd) {
			if (e.key.length === 1 && !e.altKey && e.key !== " ") {
				focusInput();
			}
			return;
		}
		if (canRun) {
			take(action.run);
		}
	});
	const onPaste = useEffectEvent((e: ClipboardEvent) => {
		if (!isField(e.target) && !large) {
			e.preventDefault();
			setDraft(draft + 1);
			type(e.clipboardData?.getData("text").trim().replace(/\s+/g, " ") ?? "");
			focusInput();
		}
	});
	const onPointerDown = useEffectEvent((e: PointerEvent) => {
		if (menu && !(e.target as Element).closest("[data-menu]")) {
			setMenu(null);
		}
	});
	useEffect(() => {
		const stop = new AbortController();
		const { signal } = stop;
		addEventListener("keydown", onKey, { signal });
		addEventListener("paste", onPaste, { signal });
		addEventListener("pointerdown", onPointerDown, { signal });
		return () => stop.abort();
	}, []);

	const start = useEffectEvent(() => {
		// Typed before React was ready, or before signing in.
		const early = input.current?.value || draftText.take();
		if (early) {
			type(early);
		}
		if (claim) {
			enterPane();
		} else if (!isPhone()) {
			focusInput();
		}
	});
	useEffect(() => start(), []);
	useEffect(() => {
		if (at === 0) {
			list.current?.scrollTo(0, 0);
		} else {
			list.current
				?.querySelector("[data-on=true]")
				?.scrollIntoView({ block: "nearest" });
		}
	}, [at, text, filter]);
	const version = notes?.version;
	useEffect(() => {
		scroller.current?.scrollTo(0, 0);
	}, [version]);

	const details = () => {
		if (reading) {
			return children;
		}
		if (typed.kind === "many") {
			return (
				<Text
					title={`${typed.urls.length} links`}
					text="Each one gets its own name."
				>
					<CreateMany
						ref={form}
						urls={typed.urls}
						links={links}
						onDone={() => {
							home();
							party();
						}}
					/>
				</Text>
			);
		}
		if (typed.kind === "refused") {
			return (
				<Text title="That link can’t be shortened" text={`${typed.why}.`} />
			);
		}
		if (!item && filter && !words) {
			return (
				<div className="grid h-full place-content-center justify-items-center gap-4 text-center">
					<Hand className="size-[88px]" />
					<Title>{filter.none}</Title>
					<Button look="quiet" onClick={home}>
						Back to all links
					</Button>
				</div>
			);
		}
		if (!item) {
			return (
				<Text
					title={`No match for ${words}`}
					text="To create a link with this name, paste an address after it."
				/>
			);
		}
		if (making && item.kind === "way") {
			return (
				<Create
					key={`typed:${draft}`}
					ref={form}
					typed={making}
					links={links}
					onDone={created}
				/>
			);
		}
		if (item.kind === "link") {
			return editing ? (
				<Edit
					key={item.key}
					link={item.link}
					links={links}
					onDone={() => {
						setEditing(false);
						focusInput();
					}}
				/>
			) : (
				<Detail key={item.key} link={item.link} links={links} onEdit={edit} />
			);
		}
		if (item.kind === "release") {
			return null;
		}
		switch (item.key) {
			case "command:sign-in":
				return <SignedOut busy={signingIn} onSignIn={signIn} />;
			case "command:new":
				return <Create key="new" name={claim} links={links} onDone={created} />;
			case "command:account":
				return (
					user && (
						<Account
							user={user}
							links={links}
							onSignOut={session.signOut}
							onDelete={session.deleteAccount}
						/>
					)
				);
			case "command:look":
			case "command:theme":
				return <Appearance />;
			case "command:keys":
				return <Shortcuts />;
			case "command:about":
				return <About />;
			case "command:sign-out":
				return (
					<Text
						title="Sign out"
						text={`You are signed in as ${user?.email}. Your short links keep working while you are signed out.`}
					>
						<Button onClick={session.signOut}>Sign out</Button>
					</Text>
				);
			default:
				return (
					<Text title={item.name} text={item.detail}>
						<Button onClick={() => run(item)}>{item.verb}</Button>
					</Text>
				);
		}
	};

	// On a phone a tap on a command has already shown what it does.
	const verb =
		item?.kind === "link"
			? "Open"
			: phone && item?.kind !== "way"
				? undefined
				: item?.verb;
	// A phone shows one side at a time. With an empty list, all there is to say is on the right.
	const paneFirst = reading ? !!notes.version : inPane || !item;
	// A phone has no tabs, so this is the way back there.
	const chip = filter?.name ?? (reading && phone ? "What’s new" : undefined);
	const about = item?.key === "command:about" ? "about" : "home";
	const tab = reading ? "notes" : about;
	const today = all.reduce((n, l) => n + (l.days.at(-1) ?? 0), 0);
	return (
		<main className="relative flex min-h-dvh flex-col items-center justify-center gap-3.5 p-6 max-phone:block max-phone:p-0">
			{!phone && <Snow className="max-phone:hidden" />}
			<h1 className="sr-only">Teensy</h1>
			<p className="sr-only" aria-live="polite">
				{openKey && item && spoken(item)}
			</p>
			<div className="glass-window glass-edge relative isolate flex h-[min(700px,calc(100dvh-106px))] w-[min(1060px,100%)] flex-col rounded-[26px] max-phone:h-dvh max-phone:w-full max-phone:rounded-none max-phone:pt-[env(safe-area-inset-top)] max-phone:after:hidden">
				<Glass kind="window" />
				<div className="flex h-[68px] flex-none items-center gap-3.5 pr-5 pl-[22px] max-phone:h-[62px] max-phone:pr-3.5 max-phone:pl-4">
					<Hand pinch={pinch} className="size-[30px]" />
					{chip && (
						<button
							type="button"
							aria-label={`Close ${chip}`}
							onClick={() => {
								if (reading) {
									home();
								} else {
									setFilter(null);
									focusInput();
								}
							}}
							className="flex h-8 max-w-[60%] flex-none items-center gap-[7px] rounded-full bg-on pr-2.5 pl-[13px] font-medium max-phone:h-11 max-phone:max-w-[45%]"
						>
							<span className="truncate">{chip}</span>
							<X size={13} className="flex-none" />
						</button>
					)}
					<input
						ref={input}
						value={text}
						onChange={(e) => type(e.target.value)}
						onPaste={({ currentTarget: { selectionStart, selectionEnd } }) => {
							if (selectionStart === 0 && selectionEnd === text.length) {
								setDraft(draft + 1);
							}
						}}
						placeholder={
							reading && phone ? "Search links" : placeholder(!!filter, !!user)
						}
						aria-label="Search links, paste a URL, or type a command"
						autoComplete="off"
						autoCapitalize="off"
						autoCorrect="off"
						spellCheck={false}
						className="h-full min-w-0 flex-1 text-xl tracking-[-0.015em] outline-0 max-phone:text-[17px]"
					/>
					{text ? (
						<IconButton aria-label="Clear" onClick={home}>
							<X size={16} />
						</IconButton>
					) : (
						user && (
							<span className="flex-none text-dim max-phone:hidden">
								{plural(today, "open")} today
							</span>
						)
					)}
				</div>
				<div className="grid min-h-0 flex-1 grid-cols-2 gap-1 px-2.5 pb-2.5 max-phone:block max-phone:overflow-hidden max-phone:px-2 max-phone:pb-0">
					{/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only keeps the focus in the search field while you click */}
					<div
						ref={list}
						onMouseDown={(e) => e.preventDefault()}
						data-away={paneFirst}
						className="fade-list -ml-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1 pb-[76px] max-phone:m-0 max-phone:h-full max-phone:pb-28 max-phone:data-[away=true]:hidden"
					>
						{!(user || words) && (
							<div className="hidden gap-2 px-3 pt-[18px] pb-3.5 max-phone:grid">
								<Wordmark className="mb-1 h-7" />
								<Title>Long links, pinched short.</Title>
								<p className="max-w-[34ch] text-dim">
									Paste one above and it’s ready to share, no account needed.
									Sign in first to keep your links.
								</p>
							</div>
						)}
						{reading && (
							<ReleaseList
								releases={releases}
								open={item?.kind === "release" ? item.release : undefined}
								onPick={({ version }) => void readNote(version)}
							/>
						)}
						{tiles.length > 0 && (
							<Tiles items={tiles} selected={item} onPick={click} onRun={run} />
						)}
						{sections.map(([title, x]) => (
							<Rows
								key={title}
								title={title}
								items={x}
								selected={item}
								links={links}
								onPick={click}
								onRun={run}
							/>
						))}
					</div>
					<section
						ref={pane}
						aria-label="Details"
						data-away={!paneFirst}
						className="glass-edge relative isolate overflow-hidden rounded-[20px] max-phone:h-[calc(100%-8px)] max-phone:data-[away=true]:hidden"
					>
						<Glass kind="pane" />
						<div
							ref={scroller}
							className="flex h-full [scrollbar-width:none] flex-col gap-6 overflow-y-auto p-[26px] pb-20 max-phone:px-5 max-phone:pt-2.5 max-phone:pb-24"
						>
							<button
								type="button"
								data-back
								onClick={() => {
									setInPane(false);
									setEditing(false);
									if (reading) {
										void readNote();
									} else if (!item) {
										home();
									}
								}}
								className="-ml-1 hidden h-11 flex-none items-center gap-1 text-dim max-phone:flex"
							>
								<ChevronLeft size={16} />
								Back
							</button>
							{details()}
						</div>
					</section>
				</div>
				{user ? (
					<button
						type="button"
						data-menu
						aria-label="Your account"
						aria-expanded={menu === "account"}
						onClick={() => setMenu(menu === "account" ? null : "account")}
						className={`${FLOAT} left-[18px] w-[46px] p-1 ${PRESS}`}
					>
						<Avatar user={user} className="size-full text-base" />
					</button>
				) : (
					<button
						type="button"
						onClick={signIn}
						className={`${FLOAT} left-[18px] flex items-center gap-[9px] pr-[18px] pl-[15px] font-semibold ${PRESS}`}
					>
						<GoogleMark />
						{signingIn ? "Waiting…" : "Sign in"}
					</button>
				)}
				{item && verb && !editing && item.key !== "command:sign-in" && (
					<div className={`${FLOAT} right-[18px] flex items-center px-[5px]`}>
						<button type="button" onClick={() => run(item)} className={PILL}>
							<b className="font-semibold text-ink">{verb}</b>
							<span className="max-phone:hidden">
								<Keys keys="↵" />
							</span>
						</button>
						{link && (
							<button
								type="button"
								data-menu
								aria-expanded={menu === "actions"}
								onClick={() => setMenu(menu === "actions" ? null : "actions")}
								className={PILL}
							>
								Actions
								<span className="max-phone:hidden">
									<Keys keys="⌘ K" />
								</span>
							</button>
						)}
					</div>
				)}
				{menu && (
					<Menu key={menu} side={menu} {...menus[menu]} onClose={closeMenu} />
				)}
			</div>
			<Footer
				tabs={{
					open: tab,
					onHome: home,
					onNotes: clear,
					onAbout: () => show("about"),
				}}
				className="max-phone:hidden"
			/>
			{reading && large && (
				<Reader
					version={notes.version ?? LATEST}
					onClose={() => setLarge(false)}
				>
					{children}
				</Reader>
			)}
		</main>
	);
}

const FLOAT =
	"glass-float glass-edge absolute bottom-[18px] z-10 h-[46px] rounded-full max-phone:bottom-[calc(18px+env(safe-area-inset-bottom))]";
const PILL =
	"flex h-9 items-center gap-[9px] rounded-full px-[11px] text-dim hover:bg-on max-phone:h-11";

const spoken = (item: Item) => {
	if (item.kind === "release") {
		return `Teensy ${item.release.version}`;
	}
	return item.kind === "link"
		? `${item.link.alias}, ${pretty(item.link.url)}`
		: item.name;
};

function placeholder(filtered: boolean, signedIn: boolean) {
	if (filtered) {
		return "Search these links";
	}
	return signedIn
		? "Search, paste or type a command"
		: "Paste a long link or a phone number";
}
