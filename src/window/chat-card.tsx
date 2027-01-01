import { ImagePlus, X } from "lucide-react";
import {
	type DragEvent,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import type { Card, CardChange } from "@/links/functions";
import { MAX_CARD_TEXT, MAX_CARD_TITLE } from "@/links/rules";
import { Button } from "@/ui/button";
import { cn } from "@/ui/cn";
import { shrinkPicture } from "@/ui/shrink-picture";
import { Fold } from "./fold";

const NAME = "Preview in chats";
export const NO_CARD: Card = { title: "", text: "", picture: null };
const isNew = (picture: string | null) => !!picture?.startsWith("data:");
const pictureOf = (files?: FileList | null) =>
	[...(files ?? [])].find((file) => file.type.startsWith("image/"));
const isTextField = (target: EventTarget | null) =>
	target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

/** What to send of a card that was edited: undefined when it is the same, null when it is empty now. */
export function cardChange(
	now: Card | null,
	before: Card | null = null,
): CardChange | null | undefined {
	const was = before ?? NO_CARD;
	const title = now?.title.trim() ?? "";
	const text = now?.text.trim() ?? "";
	const picture = now?.picture ?? null;
	if (title === was.title && text === was.text && picture === was.picture) {
		return undefined;
	}
	if (!(title || text || picture)) {
		return null;
	}
	return {
		title,
		text,
		...(picture !== was.picture && {
			picture: picture && picture.slice(picture.indexOf(",") + 1),
		}),
	};
}

/** The card as a chat shows it. People write straight on it, so there is nothing else to look at. */
function Editor({
	card,
	onChange,
	onLoading,
	site,
}: {
	card: Card;
	onChange: (part: Partial<Card>) => void;
	onLoading: (loading: boolean) => void;
	site: string;
}) {
	const latest = useRef<File>(null);
	const [over, setOver] = useState(false);
	const [problem, setProblem] = useState("");
	const take = async (file?: File) => {
		if (!file) {
			return;
		}
		latest.current = file;
		onLoading(true);
		const picture = await shrinkPicture(file).catch(() => null);
		if (latest.current !== file) {
			return;
		}
		onLoading(false);
		setProblem(picture ? "" : "That picture didn’t work. Try another one");
		if (picture) {
			onChange({ picture });
		}
	};
	const onPaste = useEffectEvent((e: ClipboardEvent) => {
		const file = pictureOf(e.clipboardData?.files);
		// A copy from a document or a table holds the text and a picture of it.
		const isText =
			isTextField(e.target) && !!e.clipboardData?.getData("text/plain");
		if (file && !isText) {
			e.preventDefault();
			void take(file);
		}
	});
	useEffect(() => {
		addEventListener("paste", onPaste);
		return () => removeEventListener("paste", onPaste);
	}, []);
	const drop = {
		onDragOver: (e: DragEvent) => {
			if (e.dataTransfer.types.includes("Files")) {
				e.preventDefault();
				setOver(true);
			}
		},
		onDragLeave: (e: DragEvent) => {
			if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
				setOver(false);
			}
		},
		onDrop: (e: DragEvent) => {
			if (e.dataTransfer.types.includes("Files")) {
				e.preventDefault();
				setOver(false);
				void take(pictureOf(e.dataTransfer.files));
			}
		},
	};
	const { picture } = card;
	return (
		<>
			<div
				{...drop}
				className={cn(
					"w-full max-w-[380px] overflow-hidden rounded-2xl bg-field inset-ring inset-ring-line",
					over && "outline-2 outline-ink",
				)}
			>
				<div className="relative">
					<label className="grid aspect-[1200/630] cursor-pointer place-items-center bg-on text-dim outline-ink focus-within:outline-2 focus-within:-outline-offset-2 hover:text-ink">
						{picture ? (
							<img
								src={isNew(picture) ? picture : `/api/pictures/${picture}`}
								alt=""
								className="size-full object-cover"
							/>
						) : (
							<span className="grid justify-items-center gap-1.5 px-6 text-center">
								<ImagePlus size={24} strokeWidth={1.8} />
								<span className="max-phone:hidden">
									Drop, paste or choose a picture
								</span>
								<span className="phone:hidden">Choose a picture</span>
							</span>
						)}
						<input
							type="file"
							accept="image/*"
							aria-label={picture ? "Change the picture" : "Choose a picture"}
							onChange={(e) => {
								void take(e.target.files?.[0]);
								e.target.value = "";
							}}
							className="sr-only"
						/>
					</label>
					{picture && (
						<button
							type="button"
							aria-label="Remove the picture"
							title="Remove the picture"
							onClick={() => onChange({ picture: null })}
							className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/55 text-white max-phone:size-11"
						>
							<X size={16} strokeWidth={2.2} />
						</button>
					)}
				</div>
				<div className="grid gap-0.5 px-3.5 pt-2.5 pb-3">
					<input
						name="card-title"
						aria-label="Title"
						placeholder="Title"
						maxLength={MAX_CARD_TITLE}
						autoComplete="off"
						value={card.title}
						onChange={(e) => onChange({ title: e.target.value })}
						className="-mx-1.5 h-8 rounded-lg px-1.5 text-[15px] font-semibold outline-0 hover:bg-hover focus:bg-on max-phone:h-11 max-phone:text-base"
					/>
					<textarea
						name="card-text"
						aria-label="Text"
						placeholder="A line or two about it"
						maxLength={MAX_CARD_TEXT}
						value={card.text}
						onChange={(e) =>
							onChange({ text: e.target.value.replace(/\n/g, " ") })
						}
						className="-mx-1.5 field-sizing-content min-h-8 resize-none rounded-lg px-1.5 py-1 leading-snug outline-0 hover:bg-hover focus:bg-on max-phone:min-h-11 max-phone:py-2.5 max-phone:text-base"
					/>
					<span className="truncate pt-0.5 text-[13px] text-dim">{site}</span>
				</div>
			</div>
			<p
				role="status"
				className={cn("text-[13px]", problem ? "text-bad" : "text-dim")}
			>
				{problem ||
					"WhatsApp, Slack and others show this when you share the link. If you leave it empty, they show the preview of the page it opens."}
			</p>
		</>
	);
}

/** The title, text and picture of a shared link. Without an account it is a reason to make one. */
export function ChatCard({
	card,
	onChange,
	onLoading,
	site,
	startsOpen,
	onSignIn,
}: {
	card: Card | null;
	onChange: (part: Partial<Card>) => void;
	/** A new picture is not in the card yet. */
	onLoading: (loading: boolean) => void;
	site: string;
	startsOpen?: boolean;
	/** Set for someone without an account. */
	onSignIn?: () => void;
}) {
	const [open, setOpen] = useState(startsOpen || !!card);
	return (
		<Fold
			name={NAME}
			detail="Your own picture and text"
			open={open}
			onToggle={() => setOpen(!open)}
		>
			{onSignIn ? (
				<div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-on p-4">
					<p className="min-w-[24ch] flex-1">
						Sign in to choose the title, text and picture that WhatsApp, Slack
						and others show for your link. It’s free.
					</p>
					<Button onClick={onSignIn}>Sign in</Button>
				</div>
			) : (
				<Editor
					card={card ?? NO_CARD}
					onChange={onChange}
					onLoading={onLoading}
					site={site}
				/>
			)}
		</Fold>
	);
}
