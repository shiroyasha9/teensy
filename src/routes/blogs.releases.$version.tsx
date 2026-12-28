import { createFileRoute, redirect } from "@tanstack/react-router";
import { bodies } from "@/blog/bodies";
import { releasePath } from "@/blog/latest";
import { BlogPage, Cover, releaseDate } from "@/blog/page";
import { releases } from "@/blog/releases";

const find = (version: string) => releases.find((r) => r.version === version);

export const Route = createFileRoute("/blogs/releases/$version")({
	beforeLoad: ({ params }) => {
		if (!find(params.version)) {
			throw redirect({ to: "/blogs" });
		}
	},
	head: ({ params }) => ({
		meta: [
			{ title: `Teensy ${params.version}: Release Notes` },
			{ name: "description", content: find(params.version)?.subtitle },
		],
	}),
	component: Release,
});

function Release() {
	const { version } = Route.useParams();
	const release = find(version);
	if (!release) {
		return null;
	}
	const { subtitle, date, changelog, cover } = release;
	const at = releases.indexOf(release);
	const older = releases[at + 1];
	return (
		<BlogPage>
			<article className="glass-window glass-edge relative w-full overflow-hidden rounded-[26px] bg-paper">
				<Cover
					version={version}
					wallpaper={cover}
					className="h-[250px] text-[120px] max-phone:h-[170px] max-phone:text-[80px]"
				/>
				<div className="px-12 pt-10 pb-12 max-phone:px-5 max-phone:pt-7 max-phone:pb-8">
					<h1 className="text-[40px] leading-tight font-semibold tracking-[-0.04em] max-phone:text-[32px]">
						Teensy {version}
					</h1>
					<p className="mt-1 text-lg">{subtitle}</p>
					<p className="mt-2 flex flex-wrap gap-x-4 text-dim">
						<time dateTime={date}>{releaseDate(date)}</time>
						<a
							href={changelog}
							target="_blank"
							rel="noopener noreferrer"
							className="underline underline-offset-3"
						>
							Changelog on GitHub
						</a>
					</p>
					<div className="post mt-8">{bodies[version]}</div>
					<nav className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line pt-6 font-medium">
						<a
							href="/blogs"
							className="text-pop-ink underline underline-offset-3"
						>
							All releases
						</a>
						{older && (
							<a
								href={releasePath(older.version)}
								className="text-pop-ink underline underline-offset-3"
							>
								Before this: {older.version}
							</a>
						)}
					</nav>
				</div>
			</article>
		</BlogPage>
	);
}
