import { MAX_PICTURE } from "@/links/rules";

// The shape every chat shows a large preview in.
const WIDTH = 1200;
const HEIGHT = 630;
const QUALITIES = [0.85, 0.75, 0.6, 0.45, 0.3];

/** Cuts a picture to the shape of a preview and makes it small. Gives a `data:` address, or null when it is not a picture. */
export async function shrinkPicture(file: Blob) {
	const image = await createImageBitmap(file).catch(() => null);
	if (!image) {
		return null;
	}
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const context = canvas.getContext("2d");
	if (!context) {
		return null;
	}
	const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
	const width = image.width * scale;
	const height = image.height * scale;
	// A JPEG shows see-through parts in black.
	context.fillStyle = "white";
	context.fillRect(0, 0, WIDTH, HEIGHT);
	context.imageSmoothingQuality = "high";
	context.drawImage(
		image,
		(WIDTH - width) / 2,
		(HEIGHT - height) / 2,
		width,
		height,
	);
	image.close();
	for (const quality of QUALITIES) {
		const url = canvas.toDataURL("image/jpeg", quality);
		// Base64 is a third longer than the bytes.
		if (url.length * 0.75 < MAX_PICTURE) {
			return url;
		}
	}
	return null;
}
