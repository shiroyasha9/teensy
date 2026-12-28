import {
	ChartNoAxesColumn,
	Clock,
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
import { plural, sum } from "@/links/format";
import type { Link, User } from "@/links/use-links";
import type { Look } from "@/look/look";
import type { ActionItem } from "./rows";

export type Filter = {
	key: string;
	icon: LucideIcon;
	name: string;
	test: (link: Link) => boolean;
};

const FILTERS: Filter[] = [
	{
		key: "command:locked",
		icon: Lock,
		name: "Links with a password",
		test: (l) => l.locked,
	},
	{
		key: "command:ending",
		icon: Clock,
		name: "Links that expire",
		test: (l) => l.expiresAt !== null,
	},
	{
		key: "command:quiet",
		icon: ChartNoAxesColumn,
		name: "Links nobody opened this month",
		test: (l) => sum(l.days) === 0,
	},
];

/** What you can do with an address in the search field. */
export const WAYS: ActionItem[] = [
	{
		key: "way:create",
		kind: "way",
		icon: Plus,
		name: "Create link",
		detail: "Copies it for you",
		verb: "Create",
		run: (pane) => pane.save(),
	},
	{
		key: "way:name",
		kind: "way",
		icon: Pencil,
		name: "Choose the name",
		detail: "",
		verb: "Choose",
		run: (pane) => pane.focus("alias"),
	},
	{
		key: "way:week",
		kind: "way",
		icon: Clock,
		name: "Create for a week",
		detail: "Then it stops working",
		verb: "Create",
		run: (pane) => pane.save({ expiresInDays: 7 }),
	},
	{
		key: "way:password",
		kind: "way",
		icon: Lock,
		name: "Add a password",
		detail: "Asked before it opens",
		verb: "Choose",
		run: (pane) => pane.focus("password"),
	},
];

/** The commands for this person, in the order of the list. */
export function commandsFor({
	user,
	links,
	phone,
	dark,
	...to
}: {
	user: User | null;
	links: Link[];
	phone: boolean;
	dark: boolean;
	signIn: () => void;
	signOut: () => void;
	changeLook: (part: Partial<Look>) => void;
	show: () => void;
	filterBy: (filter: Filter) => void;
}) {
	const commands: (Omit<ActionItem, "kind"> | null | false)[] = [
		!user && {
			key: "command:sign-in",
			icon: LogIn,
			name: "Sign in with Google",
			detail: "Keep and change your links",
			find: "login account register",
			verb: "Sign in",
			run: to.signIn,
		},
		{
			key: "command:new",
			icon: Plus,
			name: "New link",
			detail: "Or paste the address above",
			find: "create make shorten add",
			verb: "Start",
			run: (pane) => pane.enter(),
		},
		user && {
			key: "command:account",
			icon: UserIcon,
			name: "Account",
			detail: user.name,
			find: "profile email delete me settings",
			run: to.show,
		},
		{
			key: "command:look",
			icon: Palette,
			name: "Appearance",
			detail: "Theme, wallpaper, glass",
			find: "dark light theme wallpaper frost glass background colour color settings",
			verb: "Change",
			run: (pane) => pane.enter(),
		},
		{
			key: "command:theme",
			icon: dark ? Sun : Moon,
			name: dark ? "Use light mode" : "Use dark mode",
			detail: "",
			find: "theme appearance",
			verb: "Switch",
			run: () => to.changeLook({ theme: dark ? "light" : "dark" }),
		},
		...(user ? FILTERS : []).map((filter) => ({
			key: filter.key,
			icon: filter.icon,
			name: filter.name,
			detail: plural(links.filter(filter.test).length, "link"),
			find: "filter show expire unused quiet",
			verb: "Show",
			run: () => to.filterBy(filter),
		})),
		!phone && {
			key: "command:keys",
			icon: Keyboard,
			name: "Keyboard shortcuts",
			detail: "",
			find: "help keys",
			run: to.show,
		},
		user && {
			key: "command:sign-out",
			icon: LogOut,
			name: "Sign out",
			detail: user.email,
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
export function matches(item: ActionItem, text: string) {
	const words = `${item.name} ${item.find ?? ""}`.toLowerCase().split(/\s+/);
	return text
		.split(/\s+/)
		.every((part) => words.some((word) => word.startsWith(part)));
}
