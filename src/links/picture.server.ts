import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@/server/db";
import { picture, teensy } from "@/server/db/schema";

export const PICTURES = "/api/pictures/";

/** The picture of a card, for the chats that show it. */
export async function servePicture(db: Db, id: string) {
	const [found] = await db
		.select({ data: picture.data })
		.from(picture)
		.innerJoin(teensy, eq(picture.teensyId, teensy.id))
		.where(and(eq(picture.id, id), isNull(teensy.deletedAt)))
		.limit(1);
	return found
		? new Response(new Uint8Array(found.data), {
				headers: {
					"content-type": "image/jpeg",
					// Short on the server's side, so that a picture that was removed is soon gone.
					"cache-control": "public, max-age=3600, s-maxage=600",
				},
			})
		: new Response("Not found", { status: 404 });
}
