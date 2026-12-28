import { encode } from "uqr";

export function Qr({
	address,
	className,
}: {
	address: string;
	className?: string;
}) {
	const { data, size } = encode(address, { ecc: "M", border: 2 });
	const path = data
		.flatMap((row, y) =>
			row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")),
		)
		.join("");
	return (
		<svg
			viewBox={`0 0 ${size} ${size}`}
			shapeRendering="crispEdges"
			role="img"
			aria-label={`QR code for ${address}`}
			className={className}
		>
			<path d={`M0 0h${size}v${size}H0z`} className="fill-white" />
			<path d={path} className="fill-black" />
		</svg>
	);
}
