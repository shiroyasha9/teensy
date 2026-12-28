import type { CSSProperties } from "react";
import {
	siAndroid,
	siDiscord,
	siFigma,
	siGithub,
	siGitlab,
	siGmail,
	siGooglecalendar,
	siGoogledrive,
	siGooglemaps,
	siGooglemeet,
	siIkea,
	siInstagram,
	siLinear,
	siNotion,
	siReddit,
	siSpotify,
	siStackoverflow,
	siSupabase,
	siVercel,
	siWhatsapp,
	siWikipedia,
	siX,
	siYoutube,
} from "simple-icons";
import { pretty, site } from "@/links/format";
import { cn } from "./cn";

// simple-icons no longer ships this one.
const VSCODE =
	"M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z";

type Brand = { test: RegExp; path: string; color?: string };
// Some colours are darker than the official ones, so a white name stays readable on the tile.
const BRANDS: Brand[] = [
	{ test: /^vscode\.dev/, path: VSCODE, color: "#0078d4" },
	{ test: /^(gist\.)?github\.com/, path: siGithub.path },
	{ test: /^linear\.app/, path: siLinear.path, color: "#5e6ad2" },
	{ test: /^meet\.google\./, path: siGooglemeet.path, color: "#00897b" },
	{
		test: /^calendar\.google\./,
		path: siGooglecalendar.path,
		color: "#4285f4",
	},
	{ test: /^mail\.google\./, path: siGmail.path, color: "#ea4335" },
	{
		test: /^(drive|docs)\.google\./,
		path: siGoogledrive.path,
		color: "#1a9c4b",
	},
	{
		test: /^(maps\.google\.|google\.[a-z.]+\/maps|maps\.app\.goo\.gl)/,
		path: siGooglemaps.path,
		color: "#ea4335",
	},
	{
		test: /^support\.google\.com\/android/,
		path: siAndroid.path,
		color: "#2b9e5e",
	},
	{ test: /(^|\.)notion\.(so|site|com)/, path: siNotion.path },
	{
		test: /^(m\.)?(youtube\.com|youtu\.be)/,
		path: siYoutube.path,
		color: "#ff0033",
	},
	{ test: /^figma\.com/, path: siFigma.path, color: "#f24e1e" },
	{ test: /^ikea\.com/, path: siIkea.path, color: "#0058a3" },
	{ test: /(^|\.)wikipedia\.org/, path: siWikipedia.path },
	{
		test: /^(wa\.me|(api|web|chat)\.whatsapp\.com)/,
		path: siWhatsapp.path,
		color: "#1fa855",
	},
	{ test: /^gitlab\.com/, path: siGitlab.path, color: "#e2581c" },
	{ test: /(^|\.)spotify\.com/, path: siSpotify.path, color: "#189c47" },
	{ test: /(^|\.)reddit\.com/, path: siReddit.path, color: "#ff4500" },
	{ test: /^(x|twitter)\.com/, path: siX.path },
	{ test: /^instagram\.com/, path: siInstagram.path, color: "#e1306c" },
	{ test: /^stackoverflow\.com/, path: siStackoverflow.path, color: "#d96f16" },
	{ test: /^discord\.(com|gg)/, path: siDiscord.path, color: "#5865f2" },
	{ test: /(^|\.)vercel\.(com|app)/, path: siVercel.path },
	{ test: /^supabase\.com/, path: siSupabase.path, color: "#249361" },
];

export const brandOf = (url: string) => {
	const address = pretty(url);
	return BRANDS.find(({ test }) => test.test(address));
};

export function Favicon({
	url,
	className,
}: {
	url: string;
	className?: string;
}) {
	const brand = brandOf(url);
	return (
		<span
			aria-hidden="true"
			style={
				brand?.color ? ({ "--brand": brand.color } as CSSProperties) : undefined
			}
			className={cn(
				"brand grid size-5 flex-none place-items-center",
				className,
			)}
		>
			{brand ? (
				<Mark path={brand.path} className="size-full" />
			) : (
				<b className="grid size-full place-items-center rounded-[6px] bg-on text-[0.8em] leading-none font-semibold">
					{site(url)[0]?.toUpperCase()}
				</b>
			)}
		</span>
	);
}

/** A one-colour logo from simple-icons. */
export const Mark = ({
	path,
	className,
}: {
	path: string;
	className?: string;
}) => (
	<svg
		viewBox="0 0 24 24"
		fill="currentColor"
		aria-hidden="true"
		className={className}
	>
		<path d={path} />
	</svg>
);
