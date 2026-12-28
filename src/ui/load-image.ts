export async function loadImage(src: string) {
	const image = new Image();
	image.src = src;
	await image.decode();
	return image;
}
