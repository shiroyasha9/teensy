import { useNavigate, useRouter } from "@tanstack/react-router";
import {
	ArrowUpRight,
	Copy,
	Download,
	Keyboard,
	LogIn,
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
import { notesAt, releases } from "@/blog/releases";
import {
	byUse,
	chatName,
	leadsTo,
	linkAt,
	nameOf,
	plural,
	pretty,
	searchLinks,
	site,
} from "@/links/format";
import {
	aliasProblem,
	asLink,
	readInput,
	type Typed,
	urlProblem,
} from "@/links/rules";
import { useSession } from "@/links/session";
import { type Link, useLinks } from "@/links/use-links";
import { Glass } from "@/look/glass";
import { Ledge, shakeSnow } from "@/look/ledge";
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
	ABOUT,
	ACCOUNT,
	commandsFor,
	createAll,
	createNamed,
	DOMAINS,
	KEYS,
	LOOK,
	matches,
	NEW,
	PREVIEW,
	SIGN_IN,
	SIGN_UP,
	WAYS,
} from "./commands";
import { Detail } from "./detail";
import { Domains } from "./domains";
import { useGlide } from "./glide";
import { Create, type CreateHandle, CreateMany, Edit } from "./link-form";
import { Menu, type MenuAction } from "./menu";
import { Greeting, PasteButton, readClipboard } from "./phone";
import { DomainPitch, PreviewPitch } from "./pitch";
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
import { SignIn } from "./sign-in";
import { Shortcuts, Text } from "./texts";
import { Title } from "./title";
import { OVER, useAddress } from "./use-address";
import {
	addressOf,
	isRest,
	isWords,
	PRIVATE,
	PRIVATE_SIGN_UP,
	readView,
	REST,
	type View,
} from "./view";
import { PhoneExample, PhonePerks, Welcome } from "./welcome";

const TILES = 8;
// More rows than this make typing slow, and nobody reads them.
const MOST_FOUND = 100;
const COMMANDS = "What you can do";

const asItem = (link: Link): LinkItem => ({
	key: `link:${link.id}`,
	kind: "link",
	link,
});

type Kept = {
	text: string;
	name?: string;
	/** They were about to make a preview for chats. */
	card?: boolean;
};
/** What was typed has to survive signing in, which may leave the page. */
const draftText = {
	save(draft: Kept) {
		try {
			sessionStorage.setItem("draft", JSON.stringify(draft));
		} catch {
			// The browser blocks storage. The text is lost, the sign-in still works.
		}
	},
	take(): Kept {
		try {
			const draft = sessionStorage.getItem("draft");
			sessionStorage.removeItem("draft");
			return draft ? (JSON.parse(draft) as Kept) : { text: "" };
		} catch {
			return { text: "" };
		}
	},
};

const isField = (target: EventTarget | null) =>
	target instanceof HTMLElement &&
	/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

/** The whole app: one field that finds, creates and runs, a list under it, and the selected thing on the right. */
export function Window({
	notes,
	children,
}: {
	/** Set while the address is one of the release notes. Without a version it is the list of them. */
	notes: { version?: string; full?: boolean } | null;
	/** The release note at this address. */
	children: ReactNode;
}) {
	const navigate = useNavigate();
	const router = useRouter();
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
	const [view, setView] = useState(() =>
		readView(router.state.location, links),
	);
	const patch = (part: Partial<View>) =>
		setView((now) => ({ ...now, ...part }));
	const { text, filter, key: selectedKey, inPane, newName } = view;
	/** What was begun on another page: before signing in, or on the page of a link that does not exist. */
	const [begun, setBegun] = useState<Kept>({ text: "", name: newName });
	// Counts pastes over the whole text: those start a new form, typing keeps it.
	const [draft, setDraft] = useState(0);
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
	const address = notes && (notes.version ?? "all");
	const [seenAddress, setSeenAddress] = useState(address);
	if (address !== seenAddress) {
		setSeenAddress(address);
		if (address) {
			setView(REST);
		}
	}
	// Doing anything else leaves the release notes, before the address has followed.
	const reading = notes && !(text || filter || selectedKey);
	const isPrivate = [PRIVATE, PRIVATE_SIGN_UP].includes(selectedKey);
	const asksToSignIn =
		isPrivate || selectedKey === SIGN_IN || selectedKey === SIGN_UP;
	const entered = readInput(text);
	const given = asLink(entered);
	/** Someone pasted a link that they made here. */
	const own = given && linkAt(given.url, links.links, links.host);
	const why = given && !own && urlProblem(given.url, links.host);
	const typed: Typed = why ? { kind: "refused", why } : entered;
	const making = own ? null : asLink(typed);
	/** Returns whether an address will come back. */
	const saveDraft = (filledIn?: string) => {
		// Not the words that found this command.
		const begunText = filledIn || (making || typed.kind === "many" ? text : "");
		draftText.save({
			text: begunText,
			// The link that they filled in has its name with it.
			name: filledIn ? undefined : newName,
			card: filledIn !== undefined,
		});
		return !!begunText;
	};
	/** The address can't bring back what was pasted, so going back must not lose it. */
	const unsaved = () => {
		if (asksToSignIn) {
			return draftText.take().text;
		}
		return isWords(text) ? "" : text;
	};
	const place = useAddress(
		reading ? null : addressOf(view, links, phone),
		phone && inPane,
		(at) => {
			if (notesAt(at.pathname)) {
				return;
			}
			const next = readView(at, links);
			if (!asksToSignIn && [SIGN_IN, SIGN_UP].includes(next.key)) {
				saveDraft();
			}
			setView(isRest(next) ? { ...next, text: unsaved() } : next);
		},
	);
	const type = (value: string) => {
		if (notes) {
			place.jump();
		}
		patch({ ...REST, text: value, filter });
	};
	const paste = (copied: string) => {
		setDraft(draft + 1);
		type(copied.trim().replace(/\s+/g, " "));
	};
	const home = () => {
		if (reading) {
			void navigate({ to: "/" });
		} else if (router.state.location.pathname !== "/") {
			place.jump();
		}
		// They changed their mind, and get back what they were doing.
		setView({ ...REST, text: asksToSignIn ? draftText.take().text : "" });
		focusOnDesktop();
	};
	const show = (key: string, name?: string) => {
		place.jump();
		setView({ ...REST, key, inPane: true, newName: name });
	};
	/** On a phone this brings up the sheet, which the back button closes. */
	const openPane = (part?: Partial<View>) => {
		// Right after the page has loaded, `phone` is not known yet.
		if (isPhone() && !inPane) {
			place.jump();
		}
		patch({ inPane: true, ...part });
	};
	const focusPane = () =>
		setTimeout(() =>
			(
				pane.current?.querySelector<HTMLElement>("[data-first]") ??
				pane.current?.querySelector<HTMLElement>(
					"input, button:not([data-close])",
				)
			)?.focus({ preventScroll: true }),
		);
	const enterPane = () => {
		openPane();
		focusPane();
	};
	const startNew = (name?: string) => {
		show(NEW, name);
		focusPane();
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
			openPane();
			setTimeout(() => form.current?.focus(field));
		},
		save: (more) => {
			// On a phone the form, and what is wrong in it, is on the other screen.
			openPane();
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

	const google = async () => {
		setSigningIn(true);
		await session.withGoogle().catch(() => null);
		setSigningIn(false);
	};
	const words = text.trim();
	const onlyCommands = words.startsWith("/");
	const all = links.links;
	const chosen = all.find((l) => `link:${l.id}` === selectedKey);
	/** The link that is open stays in the list, or the details would show another one. */
	const withChosen = (found: Link[]) =>
		!chosen || found.includes(chosen) ? found : [chosen, ...found];

	const commands = commandsFor({
		user,
		links: all,
		// Someone may still open its address there.
		phone: phone && selectedKey !== KEYS,
		canAddDomains: links.canAddDomains,
		dark: look.theme === "dark",
		signOut: session.signOut,
		changeLook,
		show: () => openPane(),
		filterBy: (next) => {
			place.jump();
			setView({ ...REST, filter: next });
		},
	});

	const pinned = pins
		.map((id) => all.find((l) => l.id === id))
		.filter((l) => l !== undefined)
		.slice(0, TILES);
	const atRest = !reading && typed.kind === "empty" && !filter;
	const tiles = user && atRest ? pinned.map(asItem) : [];
	// Nothing is selected yet, so Enter in the empty field does nothing.
	const welcome = atRest && !selectedKey && !(user && all.length);

	const sections = ((): [string, (LinkItem | ActionItem)[]][] => {
		if (reading) {
			return [];
		}
		if (own) {
			return [["Your link", [asItem(own)]]];
		}
		if (making) {
			const same = leadsTo(making.url);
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
					withChosen(near).map(asItem),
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
			const found = withChosen(
				searchLinks(byUse(all.filter(filter.test)), text),
			);
			return [[plural(found.length, "link"), found.map(asItem)]];
		}
		if (words) {
			const part = words.replace(/^\//, "").toLowerCase();
			const found = onlyCommands
				? []
				: withChosen(searchLinks(byUse(all), text).slice(0, MOST_FOUND));
			const running = commands.filter((c) => matches(c, part));
			const name = words.replace(/\s+/g, "-");
			if (!(found.length || running.length || aliasProblem(name))) {
				return [
					["New link", [createNamed(name)]],
					[COMMANDS, commands],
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
				[COMMANDS, running],
			];
			return commandsFirst ? lists.reverse() : lists;
		}
		const rest = all.filter((l) => !(user && pinned.includes(l))).map(asItem);
		return user
			? [
					[tiles.length ? "Everything else" : "Your links", rest],
					[COMMANDS, commands],
				]
			: [
					["Made in this browser", rest],
					[COMMANDS, commands],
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
	const rowKey = asksToSignIn ? SIGN_IN : selectedKey;
	const openKey = reading ? `release:${notes.version ?? LATEST}` : rowKey;
	const at = Math.max(
		welcome ? -1 : 0,
		items.findIndex((x) => x.key === openKey),
	);
	const item = items[at];
	const link = item?.kind === "link" ? item.link : null;
	const editing = view.editing && !!link && link === chosen;

	/** `filledIn` is a link from the form on the right. */
	const askToSignIn = (joining: boolean, filledIn?: string) => {
		const kept = !asksToSignIn && saveDraft(filledIn);
		const pitched = item?.key === DOMAINS || item?.key === PREVIEW;
		if (isPrivate || pitched) {
			// Stays at its address, so that signing in shows what they came for.
			if (pitched) {
				place.again();
			}
			patch({ key: joining ? PRIVATE_SIGN_UP : PRIVATE, inPane: true });
		} else {
			const key = joining ? SIGN_UP : SIGN_IN;
			if (asksToSignIn) {
				// No step of its own, or closing would lead to the other of the two.
				openPane({ key });
			} else {
				show(key);
				patch({ kept });
			}
		}
		if (!phone) {
			focusPane();
		}
	};

	const large = !!reading && !!notes.full && !phone;
	// A phone shows the details as a sheet over the list. With an empty list, all there is to say is on the right.
	const paneFirst = reading ? !!(notes.version || notes.full) : inPane;
	const covered = phone && paneFirst;
	const side = item || welcome ? "list" : "note";
	const shown = paneFirst ? "sheet" : side;
	const closeSheet = () => {
		patch({ inPane: false, editing: false });
		if (reading) {
			void readNote();
		} else if (phone) {
			place.back();
		}
	};
	const beforeGap = useGlide(list, all);
	const leaveSheet = useSheet(pane, shade, paneFirst, closeSheet);

	const pick = (next: Item | undefined) => {
		if (next?.kind === "release") {
			void readNote(next.release.version);
		} else if (next) {
			patch({ key: next.key, editing: false });
		}
	};
	const run = (next: Item) => {
		if (next.kind === "release") {
			if (!phone) {
				void navigate({
					...releaseLink(next.release.version),
					search: { full: true },
					...OVER,
				});
			}
			return;
		}
		patch({ key: next.key });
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
			return;
		}
		if (next.kind === "release") {
			return;
		}
		place.jump();
		if (phone) {
			patch({ inPane: true });
		}
	};
	/** The pasted address of a link stops being one when that link changes. */
	const leaveOwn = own && { text: "" };
	// With its key: the first row can be open without being selected.
	const edit = () => {
		if (user || !link) {
			openPane({ key: item?.key ?? "", editing: true, ...leaveOwn });
			return;
		}
		// Asks to sign in, and is the form of this link after that.
		void navigate({
			to: "/",
			search: { link: nameOf(link), edit: true },
			// There it takes the place of the sheet with this link.
			replace: phone,
			...OVER,
		});
		setView({
			...REST,
			key: links.hasUsernames ? PRIVATE_SIGN_UP : PRIVATE,
			inPane: true,
		});
		if (!phone) {
			focusPane();
		}
	};
	const remove = (target: Link) =>
		leaveSheet(() => {
			beforeGap();
			const next = (items[at + 1] ?? items[at - 1])?.key ?? "";
			links.remove(target, () =>
				// Unless they have gone on to something else.
				setView((now) =>
					now.key === next && !now.editing
						? { ...now, key: asItem(target).key }
						: now,
				),
			);
			patch({ key: next, ...leaveOwn });
			closeSheet();
		});
	// On a phone the sheet has to be there first.
	const wait = phone ? 320 : 120;
	/** The hand squeezes the long link, the snow falls off the window, and then there is confetti. */
	const celebrate = (fresh: Link[]) => {
		setView({ ...REST, key: `link:${fresh[0]?.id}` });
		focusOnDesktop();
		setMade(fresh);
		setPinch(true);
		shakeSnow();
		setTimeout(() => setPinch(false), 400);
		setTimeout(() => {
			// Out of the name of the new link, as the snow falls past it.
			const name = pane.current?.querySelector("h2");
			if (name) {
				confetti(name);
			}
		}, wait + 480);
		setTimeout(() => setMade((now) => (now === fresh ? [] : now)), wait + 1000);
	};
	const created = (fresh: Link) => {
		celebrate([fresh]);
		if (phone) {
			patch({ inPane: true });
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
					name: "Copy link",
					keys: "⌘ C",
					key: "c",
					inDetails: true,
					run: () => links.copy(link),
				},
				{
					icon: Download,
					name: "Save QR code",
					run: () => links.saveQr(link),
				},
				{
					icon: Pencil,
					name: "Edit",
					keys: "⌘ E",
					key: "e",
					inDetails: true,
					run: edit,
				},
				...(user
					? [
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
		{ icon: UserIcon, name: "Account", run: () => show(ACCOUNT) },
		{ icon: Palette, name: "Appearance", run: () => show(LOOK) },
		...(phone
			? []
			: [
					{
						icon: Keyboard,
						name: "Keyboard shortcuts",
						run: () => show(KEYS),
					},
				]),
		{ icon: LogOut, name: "Sign out", run: session.signOut },
	];

	const menus = {
		account: {
			title: user?.name,
			detail: user?.handle,
			actions: accountActions,
		},
		actions: {
			title: link ? links.short(link) : undefined,
			actions,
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
				patch({ editing: false });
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
			return take(() => show(KEYS));
		}
		if (e.key === "Backspace" && !text && filter && !cmd) {
			return patch({ filter: null });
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
		const early = input.current?.value;
		if (early && early !== text) {
			type(early);
		}
		// Signing in happens elsewhere. On any other page it is a leftover.
		const kept = asksToSignIn ? null : draftText.take();
		const before = !reading && isRest(view) ? kept : null;
		if (before?.name || before?.text || before?.card) {
			setBegun(before);
		}
		if (before?.name) {
			startNew(before.name);
		} else if (before?.text) {
			type(before.text);
			if (user) {
				openPane();
			}
		} else if (user && before?.card) {
			show(PREVIEW);
		} else if (
			newName ||
			(!isPhone() &&
				(asksToSignIn ||
					selectedKey === NEW ||
					(user && selectedKey === PREVIEW)))
		) {
			focusPane();
		} else if (!isPhone()) {
			focusInput();
		}
	});
	useEffect(() => start(), []);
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
		onGoogle: () => void google(),
		onSignUp: links.hasUsernames ? () => askToSignIn(true) : undefined,
		domains: links.canAddDomains,
	};
	const pitch = { ...greet, host: links.host };
	const showLink = (one: Link) => {
		click(asItem(one));
		focusOnDesktop();
	};
	const isBegun = !!newName && newName === begun.name;
	const details = () => {
		if (reading) {
			return children;
		}
		if (welcome) {
			return <Welcome {...greet} />;
		}
		if (asksToSignIn) {
			const joining =
				selectedKey === SIGN_UP || selectedKey === PRIVATE_SIGN_UP;
			return (
				<SignIn
					key={selectedKey}
					joining={joining}
					why={
						isPrivate
							? "You need a free account for this. Afterwards you come back here."
							: undefined
					}
					kept={view.kept}
					usernames={links.hasUsernames}
					busy={signingIn}
					session={session}
					onGoogle={google}
					onSwitch={() => askToSignIn(!joining)}
				/>
			);
		}
		if (typed.kind === "many") {
			return (
				<Text
					title={`${typed.urls.length} links`}
					text="Each one gets a random name."
				>
					<CreateMany
						ref={form}
						urls={typed.urls}
						links={links}
						onDone={(fresh) => {
							celebrate(fresh);
							if (phone) {
								place.back();
							}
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
					atHome={text === begun.text}
					showCard={begun.card && text === begun.text}
					links={links}
					onSignIn={(filledIn) => askToSignIn(false, filledIn)}
					onShow={showLink}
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
						patch({ editing: false });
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
			case PREVIEW:
			case NEW:
				if (item.key === PREVIEW && !user) {
					return <PreviewPitch {...pitch} />;
				}
				return (
					<Create
						key={`${item.key}:${newName}`}
						name={newName}
						showCard={item.key === PREVIEW || (isBegun && begun.card)}
						atHome={isBegun}
						links={links}
						onSignIn={(filledIn) => askToSignIn(false, filledIn)}
						onShow={(one) =>
							// Not a step: coming back would find this form empty.
							patch({ key: asItem(one).key, newName: undefined })
						}
						onDone={created}
					/>
				);
			case "command:named":
				return (
					<Text title={`No link called ${words}`}>
						<Button onClick={() => run(item)}>{item.name}</Button>
					</Text>
				);
			case ACCOUNT:
				return user && <Account user={user} links={links} session={session} />;
			case LOOK:
			case "command:theme":
				return <Appearance />;
			case DOMAINS:
				return user ? <Domains links={links} /> : <DomainPitch {...pitch} />;
			case KEYS:
				return <Shortcuts />;
			case ABOUT:
				return <About usernames={links.hasUsernames} />;
			case "command:sign-out":
				return (
					<Text
						title="Sign out"
						text={`You are signed in as ${user?.handle}. Your links keep working while you are signed out.`}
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
	const about = item?.key === ABOUT && (inPane || !phone) ? "about" : "home";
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
								patch({ filter: null });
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
						aria-label={placeholder(!!filter, !!user)}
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
						{item && verb && !editing && (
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
								{/* The sheet of a guest has all of them. */}
								{link && (user || !phone) && (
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
						onClick={() => askToSignIn(false)}
						className={`${FLOAT} ${CORNER} flex items-center gap-[9px] pr-[18px] pl-[15px] font-semibold ${PRESS}`}
					>
						<LogIn size={17} strokeWidth={2.2} />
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
						onNotes: () => setView(REST),
						onAbout: () => show(ABOUT),
					}}
				/>
				<PasteButton onClick={pasteCopied} />
			</div>
			{reading && large && (
				<Reader
					version={notes.version ?? LATEST}
					onClose={() => {
						if (!place.back()) {
							void navigate({
								to: ".",
								search: { full: undefined },
								replace: true,
							});
						}
					}}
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
		return "Search";
	}
	return signedIn
		? "Search your links, or paste a new one"
		: "Paste a long link or a phone number";
}
