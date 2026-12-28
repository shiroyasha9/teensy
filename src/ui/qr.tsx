import { encode } from "uqr";
import { loadImage } from "./load-image";

const LOGO = "/icon.png";
/** How much of the code the hand covers. A quarter of the squares can be missing before it stops scanning. */
const LOGO_PART = 0.24;
/** At least this wide. */
const PNG_SIZE = 1024;

/** One square of the code is 1 wide. The hand sits in a white box in the middle. */
function draw(address: string) {
	const { data, size } = encode(address, { ecc: "Q", border: 2 });
	const path = data
		.flatMap((row, y) =>
			row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")),
		)
		.join("");
	const side = size * LOGO_PART;
	const at = (size - side) / 2;
	return {
		size,
		path,
		box: { at, side, round: side / 4 },
		hand: { at: at + side * 0.08, side: side * 0.84 },
	};
}

export function Qr({
	address,
	className,
}: {
	address: string;
	className?: string;
}) {
	const { size, path, box, hand } = draw(address);
	return (
		<svg
			viewBox={`0 0 ${size} ${size}`}
			role="img"
			aria-label={`QR code for ${address}`}
			className={className}
		>
			<path d={`M0 0h${size}v${size}H0z`} className="fill-white" />
			<path d={path} shapeRendering="crispEdges" className="fill-black" />
			<rect
				x={box.at}
				y={box.at}
				width={box.side}
				height={box.side}
				rx={box.round}
				className="fill-white"
			/>
			<image
				href={LOGO}
				x={hand.at}
				y={hand.at}
				width={hand.side}
				height={hand.side}
			/>
		</svg>
	);
}

/** Saves the same code as a picture that is large enough to print. */
export async function downloadQr(address: string, name: string) {
	const { size, path, box, hand } = draw(address);
	// A whole number of pixels for each square, so that its edges stay sharp.
	const scale = Math.ceil(PNG_SIZE / size);
	const canvas = document.createElement("canvas");
	canvas.width = size * scale;
	canvas.height = size * scale;
	const pen = canvas.getContext("2d");
	if (!pen) {
		return false;
	}
	const image = await loadImage(LOGO);
	pen.scale(scale, scale);
	pen.fillStyle = "white";
	pen.fillRect(0, 0, size, size);
	pen.fillStyle = "black";
	pen.fill(new Path2D(path));
	pen.fillStyle = "white";
	pen.beginPath();
	pen.roundRect(box.at, box.at, box.side, box.side, box.round);
	pen.fill();
	pen.drawImage(image, hand.at, hand.at, hand.side, hand.side);
	const link = document.createElement("a");
	link.download = `teensy-${name.replace(/[^\w-]+/g, "-")}.png`;
	link.href = canvas.toDataURL("image/png");
	link.click();
	return true;
}
