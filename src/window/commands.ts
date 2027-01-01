import {
	ChartNoAxesColumn,
	Clock,
	ClockAlert,
	Globe,
	ImagePlus,
	Info,
	Keyboard,
	Lock,
	LogIn,
	LogOut,
	type LucideIcon,
	Moon,
	Palette,
	Pencil,
	Plus,
	Sun,
	User as UserIcon,
} from "lucide-react";
import { hasExpired, plural, sum } from "@/links/format";
import { DAY } from "@/links/rules";
import type { Link, User } from "@/links/use-links";
import type { Look } from "@/look/look";
import type { ActionItem } from "./rows";

export const ABOUT = "command:about";
export const ACCOUNT = "command:account";
export const DOMAINS = "command:domains";
export const KEYS = "command:keys";
export const LOOK = "command:look";
export const NEW = "command:new";
export const PREVIEW = "command:preview";
export const SIGN_IN = "command:sign-in";
export const SIGN_UP = "command:sign-up";

export type Filter = {
	key: string;
	/** What the address calls it, as in /?show=password. */
	show: string;
	icon: LucideIcon;
	name: string;
	test: (link: Link) => boolean;
	/** What to say when there are none. */
	none: string;
};

export const FILTERS: Filter[] = [
	{
		key: "command:locked",
		show: "password",
		icon: Lock,
		name: "Links with a password",
		test: (l) => l.locked,
		none: "None of your links have a password",
	},
	{
		key: "command:ending",
		show: "expiring",
		icon: Clock,
		name: "Links that expire",
		test: (l) => l.expiresAt !== null && !hasExpired(l),
		none: "None of your links will expire",
	},
	{
		key: "command:expired",
		show: "expired",
		icon: ClockAlert,
		name: "Expired links",
		test: hasExpired,
		none: "None of your links have expired",
	},
	{
		key: "command:quiet",
		show: "unused",
		icon: ChartNoAxesColumn,
		name: "Links nobody opened in 30 days",
		test: (l) => sum(l.days) === 0 && l.createdAt < Date.now() - 30 * DAY,
		none: "Every link older than 30 days was opened lately",
	},
];

/** What you can do with an address in the search field. */
export const WAYS: ActionItem[] = [
	{
		key: "way:create",
		kind: "way",
		icon: Plus,
		name: "Create link",
		hue: "violet",
		detail: "Copies it for you",
		run: (pane) => pane.save(),
	},
	{
		key: "way:name",
		kind: "way",
		icon: Pencil,
		hue: "blue",
		name: "Choose the name",
		detail: "",
		run: (pane) => pane.focus("alias"),
	},
	{
		key: "way:week",
		kind: "way",
		icon: Clock,
		hue: "amber",
		name: "Create for a week",
		detail: "Then it stops working",
		run: (pane) => pane.save({ expiresInHours: 7 * 24 }),
	},
	{
		key: "way:password",
		kind: "way",
		icon: Lock,
		hue: "teal",
		name: "Add a password",
		detail: "Asked before it opens",
		run: (pane) => pane.focus("password"),
	},
];

export const createAll = (count: number): ActionItem => ({
	key: "way:all",
	kind: "way",
	icon: Plus,
	hue: "violet",
	name: `Create ${count} links`,
	detail: "Each one gets a random name",
	run: (pane) => pane.save(),
});

/** Offered when nothing was found for the words in the search field. */
export const createNamed = (alias: string): ActionItem => ({
	key: "command:named",
	kind: "command",
	icon: Plus,
	hue: "violet",
	name: `Create a link called ${alias}`,
	detail: "",
	instant: true,
	run: (pane) => pane.start(alias),
});

/** The commands for this person, in the order of the list. */
export function commandsFor({
	user,
	links,
	phone,
	canAddDomains,
	dark,
	...to
}: {
	user: User | null;
	links: Link[];
	phone: boolean;
	canAddDomains: boolean;
	dark: boolean;
	signOut: () => void;
	changeLook: (part: Partial<Look>) => void;
	show: () => void;
	filterBy: (filter: Filter) => void;
}) {
	const commands: (Omit<ActionItem, "kind"> | null | false)[] = [
		!user && {
			key: SIGN_IN,
			icon: LogIn,
			hue: "violet",
			name: "Sign in",
			detail: "Or create an account",
			find: "login log account register signup up join google username password",
			run: (pane) => pane.enter(),
		},
		{
			key: NEW,
			icon: Plus,
			hue: "pink",
			name: "New link",
			detail: "Or paste a long link above",
			find: "create make shorten add",
			run: (pane) => pane.enter(),
		},
		{
			key: PREVIEW,
			icon: ImagePlus,
			hue: "amber",
			name: "Your own preview in chats",
			detail: "For WhatsApp, Slack and others",
			find: "card picture image title text share social whatsapp slack og",
			run: (pane) => pane.enter(),
		},
		canAddDomains && {
			key: DOMAINS,
			icon: Globe,
			hue: "violet",
			name: "Your own domains",
			detail: "Links on an address that is yours",
			find: "custom domain dns brand settings",
			run: (pane) => pane.enter(),
		},
		user && {
			key: ACCOUNT,
			icon: UserIcon,
			hue: "blue",
			name: "Account",
			detail: user.name,
			find: "profile email delete me settings password username google connect",
			run: to.show,
		},
		{
			key: LOOK,
			icon: Palette,
			hue: "teal",
			name: "Appearance",
			detail: "Theme, wallpaper, glass, snow",
			find: "dark light theme wallpaper frost glass snow background colour color settings",
			run: (pane) => pane.enter(),
		},
		{
			key: "command:theme",
			icon: dark ? Sun : Moon,
			hue: "amber",
			instant: true,
			name: dark ? "Use light mode" : "Use dark mode",
			detail: "",
			find: "theme appearance",
			verb: "Switch",
			run: () => to.changeLook({ theme: dark ? "light" : "dark" }),
		},
		...FILTERS.map((filter) => {
			const found = links.filter(filter.test).length;
			return (
				!!user &&
				found > 0 && {
					key: filter.key,
					icon: filter.icon,
					hue: "slate" as const,
					instant: true,
					name: filter.name,
					detail: plural(found, "link"),
					find: "filter show expire unused quiet",
					verb: "Show",
					run: () => to.filterBy(filter),
				}
			);
		}),
		!phone && {
			key: KEYS,
			icon: Keyboard,
			hue: "slate",
			name: "Keyboard shortcuts",
			detail: "",
			find: "help keys",
			run: to.show,
		},
		{
			key: ABOUT,
			icon: Info,
			hue: "pink",
			name: "About Teensy",
			detail: "What’s new, apps, who made it",
			find: "help contact privacy changelog blog release news github coffee android extension vscode",
			run: to.show,
		},
		user && {
			key: "command:sign-out",
			icon: LogOut,
			hue: "slate",
			name: "Sign out",
			detail: user.handle,
			find: "logout leave exit",
			verb: "Sign out",
			run: to.signOut,
		},
	];
	return commands
		.filter((command) => !!command)
		.map((command): ActionItem => ({ ...command, kind: "command" }));
}

/** Every typed word has to start a word of the command. */
export function matches(item: Pick<ActionItem, "name" | "find">, text: string) {
	const words = `${item.name} ${item.find ?? ""}`.toLowerCase().split(/\s+/);
	return text
		.split(/\s+/)
		.every((part) => words.some((word) => word.startsWith(part)));
}
