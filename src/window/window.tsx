import { useNavigate } from "@tanstack/react-router";
import {
	ArrowUpRight,
	Copy,
	Download,
	Keyboard,
	LogOut,
	Palette,
	Pencil,
	Plus,
	Search,
	Trash2,
	User as UserIcon,
	X,
} from "lucide-react";
import {
	type CSSProperties,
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
import { aliasProblem, asLink, readInput } from "@/links/rules";
import { useSession } from "@/links/session";
import { type Link, useLinks } from "@/links/use-links";
import { Glass } from "@/look/glass";
import { Ledge, shakeSnow } from "@/look/ledge";
import { LOOK_PATH } from "@/look/look";
import { useLook } from "@/look/look-provider";
import { Snow } from "@/look/snow";
import { Avatar } from "@/ui/avatar";
import { Button, IconButton, PRESS } from "@/ui/button";
import { confetti } from "@/ui/confetti";
import { Hand } from "@/ui/hand";
import { Keys } from "@/ui/keys";
import { Toaster, undoLast } from "@/ui/toast";
import { isPhone, usePhone } from "@/ui/use-phone";
import { About, Footer } from "./about";
import { Account } from "./account";
import { Appearance } from "./appearance";
import {
	commandsFor,
	createAll,
	createNamed,
	type Filter,
	LOOK,
	matches,
	WAYS,
} from "./commands";
import { Detail } from "./detail";
import { Domains } from "./domains";
import { useGlide } from "./glide";
import { Create, type CreateHandle, CreateMany, Edit } from "./link-form";
import { Menu, type MenuAction } from "./menu";
import { Greeting, PasteButton, readClipboard } from "./phone";
import {
	type ActionItem,
	type Item,
	type LinkItem,
	type Pane,
	Rows,
	runsOnClick,
	Tiles,
} from "./rows";
import { useSheet } from "./sheet";
import { Shortcuts, Text } from "./texts";
import { Title } from "./title";
import { GoogleMark, PhoneExample, PhonePerks, Welcome } from "./welcome";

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
	settings,
	children,
}: {
	claim?: string;
	/** Set while the address is one of the release notes. Without a version it is the list of them. */
	notes: { version?: string } | null;
	/** The address is the one of the settings. */
	settings: boolean;
	/** The release note at this address. */
	children: ReactNode;
}) {
	const navigate = useNavigate();
	const links = useLinks();
	const { user } = links;
	const session = useSession(links.sampleSignIn);
	const { look, change: changeLook } = useLook();
	const phone = usePhone();

	// Tiles keep their place while you use them.
	const [pins] = useState(() =>
		byUse(links.links)
			.slice(0, TILES * 2)
			.map((l) => l.id),
	);
	const [text, setText] = useState("");
	/** The text from before signing in. */
	const [kept, setKept] = useState("");
	// Counts pastes over the whole text: those start a new form, typing keeps it.
	const [draft, setDraft] = useState(0);
	const [filter, setFilter] = useState<Filter | null>(null);
	const [selectedKey, setSelectedKey] = useState(
		settings ? LOOK : claim ? "command:new" : "",
	);
	const [editing, setEditing] = useState(false);
	const [inPane, setInPane] = useState(settings || !!claim);
	/** The name that "New link" starts with. */
	const [newName, setNewName] = useState(claim);
	const [large, setLarge] = useState(false);
	const [menu, setMenu] = useState<"account" | "actions" | null>(null);
	const [signingIn, setSigningIn] = useState(false);
	const [pinch, setPinch] = useState(false);
	/** The links that were made a moment ago. */
	const [made, setMade] = useState<Link[]>([]);
	const input = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const pane = useRef<HTMLElement>(null);
	const shade = useRef<HTMLDivElement>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const form = useRef<CreateHandle>(null);

	const focusInput = () => input.current?.focus({ preventScroll: true });
	/** On a phone the keyboard would cover half of the screen. */
	const focusOnDesktop = () => {
		if (!phone) {
			focusInput();
		}
	};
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
		setNewName(undefined);
	};
	const paste = (copied: string) => {
		setDraft(draft + 1);
		type(copied.trim().replace(/\s+/g, " "));
	};
	const reset = () => {
		type("");
		setFilter(null);
	};
	const home = () => {
		reset();
		focusOnDesktop();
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
				?.querySelector<HTMLElement>("input, button:not([data-close])")
				?.focus({ preventScroll: true }),
		);
	};
	const startNew = (name?: string) => {
		show("new");
		setNewName(name);
		enterPane();
	};
	const pasteCopied = () =>
		readClipboard((copied) => {
			paste(copied);
			focusOnDesktop();
		}, focusInput);
	const paneActions: Pane = {
		enter: enterPane,
		start: startNew,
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
	/** `draft` is a link that was filled in on the right. */
	const signIn = async (draft?: string) => {
		setSigningIn(true);
		// Not the words that found this command.
		draftText.save(draft || (making || typed.kind === "many" ? text : ""));
		await session.signIn(newName).catch(() => null);
		setSigningIn(false);
	};
	const words = text.trim();
	const onlyCommands = words.startsWith("/");
	const all = links.links;

	const commands = commandsFor({
		user,
		links: all,
		phone,
		canAddDomains: links.canAddDomains,
		dark: look.theme === "dark",
		signIn: () => void signIn(),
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
	const [atSettings, setAtSettings] = useState(settings);
	if (settings !== atSettings) {
		setAtSettings(settings);
		if (settings && selectedKey !== LOOK) {
			clear();
			setSelectedKey(LOOK);
			setInPane(true);
		} else if (!settings && selectedKey === LOOK) {
			setSelectedKey("");
			setInPane(false);
		}
	}
	// Typing leaves the release notes, before the address has followed.
	const reading = notes && !text && !filter;
	if (large && !reading) {
		setLarge(false);
	}
	const atRest = !reading && typed.kind === "empty" && !filter;
	const tiles = user && atRest ? pinned.map(asItem) : [];
	// Nothing is selected yet, so Enter in the empty field does nothing.
	const welcome = atRest && !selectedKey && !(user && all.length);
	const resting = commands.filter((c) => c.key !== "command:sign-in");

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
			return [[plural(found.length, "link"), found.map(asItem)]];
		}
		if (words) {
			const part = words.replace(/^\//, "").toLowerCase();
			const found = onlyCommands
				? []
				: searchLinks(byUse(all), text).slice(0, MOST_FOUND);
			const running = commands.filter((c) => matches(c, part));
			const name = words.replace(/\s+/g, "-");
			if (!(found.length || running.length || aliasProblem(name))) {
				return [
					["New link", [createNamed(name)]],
					["Commands", resting],
				];
			}
			// A command goes before links that only have the word in their address, but Enter must not sign out by surprise.
			const inAlias = found[0]?.alias.toLowerCase().includes(part);
			const commandsFirst =
				!inAlias &&
				running.some(
					(c) =>
						c.key !== "command:sign-out" && matches({ name: c.name }, part),
				);
			const lists: [string, (LinkItem | ActionItem)[]][] = [
				["Links", found.map(asItem)],
				["Commands", running],
			];
			return commandsFirst ? lists.reverse() : lists;
		}
		const rest = all.filter((l) => !(user && pinned.includes(l))).map(asItem);
		return user
			? [
					[tiles.length ? "Everything else" : "Your links", rest],
					["Commands", commands],
				]
			: [
					["Made just now", rest],
					["Commands", resting],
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
		welcome ? -1 : 0,
		items.findIndex((x) => x.key === openKey),
	);
	const item = items[at];
	const link = item?.kind === "link" ? item.link : null;

	// A phone shows the details as a sheet over the list. With an empty list, all there is to say is on the right.
	const paneFirst = reading ? !!notes.version : inPane;
	const covered = phone && paneFirst;
	const side = item || welcome ? "list" : "note";
	const shown = paneFirst ? "sheet" : side;
	const closeSheet = () => {
		setInPane(false);
		setEditing(false);
		if (settings) {
			setSelectedKey("");
		}
		if (reading) {
			void readNote();
		}
	};
	const beforeGap = useGlide(list, all);
	const leaveSheet = useSheet(pane, shade, paneFirst, closeSheet);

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
	const remove = (target: Link) =>
		leaveSheet(() => {
			beforeGap();
			links.remove(target);
			setSelectedKey((items[at + 1] ?? items[at - 1])?.key ?? "");
			closeSheet();
		});
	// On a phone the sheet has to be there first.
	const wait = phone ? 320 : 120;
	/** The hand squeezes the long link, the snow falls off the window, and then there is confetti. */
	const celebrate = (fresh: Link[]) => {
		home();
		setSelectedKey(`link:${fresh[0]?.id}`);
		setMade(fresh);
		setPinch(true);
		shakeSnow();
		setTimeout(() => setPinch(false), 400);
		setTimeout(() => {
			if (pane.current) {
				confetti(pane.current);
			}
		}, wait + 300);
		setTimeout(() => setMade((now) => (now === fresh ? [] : now)), wait + 1000);
	};
	const created = (fresh: Link) => {
		celebrate([fresh]);
		if (phone) {
			setInPane(true);
		}
	};

	const actions: MenuAction[] = link
		? [
				{
					icon: ArrowUpRight,
					name: "Open",
					keys: "↵",
					inDetails: true,
					run: () => links.open(link),
				},
				{
					icon: Copy,
					name: "Copy short link",
					keys: "⌘ C",
					key: "c",
					inDetails: true,
					run: () => links.copy(link),
				},
				{
					icon: Download,
					name: "Download QR code",
					run: () => links.saveQr(link),
				},
				...(user
					? [
							{
								icon: Pencil,
								name: "Edit",
								keys: "⌘ E",
								key: "e",
								inDetails: true,
								run: edit,
							},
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
		actions: {
			title: link ? links.short(link) : undefined,
			actions: phone ? actions.filter((a) => !a.inDetails) : actions,
		},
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
		focusOnDesktop();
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
			return take(() => {
				setMenu(menu === "actions" || !link ? null : "actions");
				if (!(link || text || (isField(e.target) && !inInput))) {
					type("/");
					focusInput();
				}
			});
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
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			return take(() => onArrow(e.key));
		}
		if (/^Arrow(Left|Right)$/.test(e.key) && tiles[at] && !cmd) {
			const next = at + (e.key === "ArrowRight" ? 1 : -1);
			return take(() => next < tiles.length && moveTo(next));
		}
		if (
			e.key === "Enter" &&
			item &&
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
		const copied = e.clipboardData?.getData("text");
		const isFile = !!e.clipboardData?.files.length;
		if (copied && !isFile && !isField(e.target) && !large) {
			e.preventDefault();
			paste(copied);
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
		const before = draftText.take();
		const early = input.current?.value || before;
		if (early) {
			type(early);
			setKept(before ?? "");
		}
		if (claim) {
			enterPane();
		} else if (!isPhone()) {
			focusInput();
		}
	});
	useEffect(() => start(), []);
	/** The settings have an address of their own, so that people can share it. */
	const followSettings = useEffectEvent(() => {
		if ((selectedKey === LOOK) !== settings) {
			void navigate({
				to: settings ? "/" : LOOK_PATH,
				replace: !notes,
			});
		}
	});
	useEffect(() => followSettings(), [selectedKey]);
	useEffect(() => {
		if (at <= 0) {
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
	}, [version, covered]);

	const greet = {
		guest: !user,
		busy: signingIn,
		onSignIn: () => void signIn(),
		domains: links.canAddDomains,
	};
	const details = () => {
		if (reading) {
			return children;
		}
		if (welcome) {
			return <Welcome {...greet} />;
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
						onDone={celebrate}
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
					title={
						onlyCommands
							? `No command called ${words}`
							: `No link called ${words}`
					}
				/>
			);
		}
		if (making && item.kind === "way") {
			return (
				<Create
					key={`typed:${draft}`}
					ref={form}
					typed={making}
					atHome={text === kept}
					links={links}
					onSignIn={signIn}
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
				<Detail
					key={item.key}
					link={item.link}
					links={links}
					fresh={made.some((l) => l.id === item.link.id)}
					onEdit={edit}
				/>
			);
		}
		if (item.kind === "release") {
			return null;
		}
		switch (item.key) {
			case "command:sign-in":
				return <Welcome {...greet} />;
			case "command:new":
				return (
					<Create
						key={`new:${newName}`}
						name={newName}
						atHome={!!claim && newName === claim}
						links={links}
						onSignIn={signIn}
						onDone={created}
					/>
				);
			case "command:named":
				return (
					<Text title={`No link called ${words}`}>
						<Button onClick={() => run(item)}>{item.name}</Button>
					</Text>
				);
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
			case LOOK:
			case "command:theme":
				return <Appearance />;
			case "command:domains":
				return <Domains links={links} />;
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

	// On a phone a tap on a command has already run it or shown what it does.
	const other = phone || !item || item.kind === "link" ? undefined : item.verb;
	const verb = link ? "Open" : other;
	const about =
		item?.key === "command:about" && (inPane || !phone) ? "about" : "home";
	const tab = reading ? "notes" : about;
	const today = all.reduce((n, l) => n + (l.days.at(-1) ?? 0), 0);
	return (
		<main
			style={{ "--wait": `${wait}ms` } as CSSProperties}
			className="relative flex min-h-dvh flex-col items-center justify-center gap-3.5 p-6 max-phone:block max-phone:h-dvh max-phone:min-h-0 max-phone:overflow-clip max-phone:p-0"
		>
			<Snow still={covered} />
			<h1 className="sr-only">Teensy</h1>
			<p className="sr-only" aria-live="polite">
				{openKey && item && spoken(item)}
			</p>
			<div
				data-shown={shown}
				className="glass-window glass-edge group/window relative isolate flex h-[min(700px,calc(100dvh-106px))] w-[min(1060px,100%)] flex-col rounded-[26px] max-phone:h-full max-phone:w-full max-phone:rounded-none max-phone:shadow-none max-phone:after:hidden"
			>
				<Glass kind="window" off={phone} />
				<Ledge />
				<Greeting pinch={pinch} today={user ? today : undefined} />
				<div
					inert={covered}
					className="phone-glass flex h-[68px] flex-none items-center gap-3.5 pr-5 pl-[22px] max-phone:absolute max-phone:inset-x-3 max-phone:top-[calc(64px+env(safe-area-inset-top))] max-phone:z-10 max-phone:h-[54px] max-phone:gap-2.5 max-phone:rounded-full max-phone:pr-1.5 max-phone:pl-[18px]"
				>
					<Hand pinch={pinch} className="size-[30px] max-phone:hidden" />
					<Search
						size={19}
						strokeWidth={2.2}
						className="hidden flex-none max-phone:block"
					/>
					{filter && (
						<button
							type="button"
							aria-label={`Close ${filter.name}`}
							onClick={() => {
								setFilter(null);
								focusInput();
							}}
							className="flex h-8 max-w-[60%] flex-none items-center gap-[7px] rounded-full bg-on pr-2.5 pl-[13px] font-medium max-phone:h-11 max-phone:max-w-[52%]"
						>
							<span className="truncate">{filter.name}</span>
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
						placeholder={placeholder(!!filter, !!user)}
						aria-label="Search links, paste a URL, or type a command"
						autoComplete="off"
						autoCapitalize="off"
						autoCorrect="off"
						spellCheck={false}
						enterKeyHint="go"
						className="h-full min-w-0 flex-1 text-xl tracking-[-0.015em] outline-0 max-phone:text-[17px]"
					/>
					{text && (
						<IconButton aria-label="Clear" onClick={home}>
							<X size={16} />
						</IconButton>
					)}
					{!text && user && (
						<>
							<span className="flex-none text-dim max-phone:hidden">
								{plural(today, "open")} today
							</span>
							<Button
								onClick={() => startNew()}
								className="-mr-1 h-9 gap-1.5 pr-4 pl-3 max-phone:hidden"
							>
								<Plus size={16} strokeWidth={2.4} />
								New link
							</Button>
						</>
					)}
					{!(text || user) && (
						<Button
							look="quiet"
							onClick={pasteCopied}
							className="-mr-1 h-9 gap-2 px-4 max-phone:hidden"
						>
							Paste
							<span className="font-medium text-dim">
								<Keys keys="⌘ V" plain />
							</span>
						</Button>
					)}
				</div>
				<div className="grid min-h-0 flex-1 grid-cols-2 gap-1 px-2.5 pb-2.5 max-phone:contents">
					{/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only keeps the focus in the search field while you click */}
					<div
						ref={list}
						onMouseDown={(e) => e.preventDefault()}
						inert={covered}
						className="fade-list -ml-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1 pb-[76px] max-phone:absolute max-phone:inset-0 max-phone:m-0 max-phone:px-3 max-phone:pt-(--under-search) max-phone:pb-[calc(92px+env(safe-area-inset-bottom))]"
					>
						{atRest && !all.length && (
							<>
								<PhoneExample {...greet} />
								{!user && <PhonePerks {...greet} />}
							</>
						)}
						{reading && (
							<div className="phone-glass max-phone:rounded-[28px] max-phone:p-1.5">
								<ReleaseList
									releases={releases}
									open={item?.kind === "release" ? item.release : undefined}
									onPick={({ version }) => void readNote(version)}
								/>
							</div>
						)}
						{tiles.length > 0 && (
							<Tiles items={tiles} selected={item} onPick={click} onRun={run} />
						)}
						{sections.map(([title, x]) => (
							<Rows
								key={filter?.key ?? title}
								title={title}
								items={x}
								selected={item}
								made={made}
								links={links}
								onPick={click}
								onRun={run}
							/>
						))}
						{atRest && !user && all.length > 0 && <PhonePerks {...greet} />}
					</div>
					{/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the sheet has a close button too */}
					<div
						ref={shade}
						onClick={() => leaveSheet(closeSheet)}
						className="absolute inset-0 z-20 hidden bg-black/40 max-phone:group-data-[shown=sheet]/window:block"
					/>
					<section
						ref={pane}
						aria-label="Details"
						data-tall={!!reading}
						className="phone-sheet glass-edge isolate overflow-hidden phone:relative phone:rounded-[20px]"
					>
						<Glass kind="pane" off={phone} />
						<span
							aria-hidden="true"
							className="absolute top-2 left-1/2 z-10 hidden h-[5px] w-9 -translate-x-1/2 rounded-full bg-key max-phone:group-data-[shown=sheet]/window:block"
						/>
						<div
							ref={scroller}
							data-scroller
							className="flex h-full [scrollbar-width:none] flex-col gap-6 overflow-y-auto overscroll-contain p-[26px] pb-20 max-phone:h-auto max-phone:min-h-0 max-phone:px-5 max-phone:group-data-[shown=note]/window:pb-6"
						>
							{details()}
						</div>
						{paneFirst && (
							<button
								type="button"
								data-close
								aria-label="Close"
								onClick={() => leaveSheet(closeSheet)}
								className={`${FLOAT} bottom-3 left-3 hidden w-12 place-items-center max-phone:grid max-phone:h-12 ${PRESS}`}
							>
								<X size={20} strokeWidth={2.2} />
							</button>
						)}
						{item && verb && !editing && item.key !== "command:sign-in" && (
							<div
								className={`${FLOAT} right-2 bottom-2 flex items-center px-[5px] max-phone:right-3 max-phone:bottom-3 max-phone:h-12`}
							>
								<button
									type="button"
									onClick={() => run(item)}
									className={PILL}
								>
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
										onClick={() =>
											setMenu(menu === "actions" ? null : "actions")
										}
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
					</section>
				</div>
				{user ? (
					<button
						type="button"
						data-menu
						aria-label="Your account"
						aria-expanded={menu === "account"}
						onClick={() => setMenu(menu === "account" ? null : "account")}
						className={`${FLOAT} ${CORNER} w-[46px] p-1 ${PRESS}`}
					>
						<Avatar user={user} className="size-full text-base" />
					</button>
				) : (
					<button
						type="button"
						onClick={() => signIn()}
						className={`${FLOAT} ${CORNER} flex items-center gap-[9px] pr-[18px] pl-[15px] font-semibold ${PRESS}`}
					>
						<GoogleMark />
						{signingIn ? "Waiting…" : "Sign in"}
					</button>
				)}
				{menu && (
					<Menu key={menu} side={menu} {...menus[menu]} onClose={closeMenu} />
				)}
				<Toaster />
			</div>
			<div
				inert={covered}
				data-away={paneFirst}
				className="phone-dock phone:contents"
			>
				<Footer
					tabs={{
						open: tab,
						onHome: home,
						onNotes: clear,
						onAbout: () => show("about"),
					}}
				/>
				<PasteButton onClick={pasteCopied} />
			</div>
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

const FLOAT = "glass-float glass-edge absolute z-10 h-[46px] rounded-full";
const CORNER =
	"bottom-[18px] left-[18px] max-phone:top-[calc(9px+env(safe-area-inset-top))] max-phone:right-4 max-phone:bottom-auto max-phone:left-auto";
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
		? "Search your links, or paste a new one"
		: "Paste a long link or a phone number";
}
