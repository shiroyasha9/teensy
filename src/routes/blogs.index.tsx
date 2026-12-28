import { createFileRoute } from "@tanstack/react-router";
import { releasePath } from "@/blog/latest";
import { BlogPage, Cover, releaseDate } from "@/blog/page";
import { releases } from "@/blog/releases";

export const Route = createFileRoute("/blogs/")({
	head: () => ({
		meta: [
			{ title: "What’s new in Teensy" },
			{
				name: "description",
				content: "Release notes for every version of Teensy.",
			},
		],
	}),
	component: Releases,
});

function Releases() {
	return (
		<BlogPage>
			<div className="glass-window glass-edge relative w-full rounded-[26px] bg-paper p-8 max-phone:p-5">
				<h1 className="text-[34px] leading-tight font-semibold tracking-[-0.035em]">
					What’s new
				</h1>
				<ul className="mt-6 grid gap-3">
					{releases.map(({ version, subtitle, date, cover }) => (
						<li key={version}>
							<a
								href={releasePath(version)}
								className="flex items-center gap-5 rounded-[18px] p-2 hover:bg-hover"
							>
								<Cover
									version={version}
									wallpaper={cover}
									small
									className="h-[92px] w-[168px] flex-none rounded-[14px] text-[38px] max-phone:w-[124px] max-phone:text-[28px]"
								/>
								<span className="grid gap-0.5">
									<strong className="text-lg font-semibold tracking-[-0.02em]">
										Teensy {version}
									</strong>
									<span>{subtitle}</span>
									<span className="text-[13px] text-dim">
										{releaseDate(date)}
									</span>
								</span>
							</a>
						</li>
					))}
				</ul>
			</div>
		</BlogPage>
	);
}
