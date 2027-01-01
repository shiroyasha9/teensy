const PIECES = 70;
const COLORS = 5;

/** Throws confetti out of an element. It draws over the page and never blocks a click. */
export function confetti(from: Element) {
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return;
	}
	const box = from.getBoundingClientRect();
	const top = box.top + box.height / 2;
	/** As high as it can fly and still be seen. */
	const room = Math.min(280, top);
	const layer = document.createElement("div");
	layer.ariaHidden = "true";
	layer.className = "pointer-events-none fixed inset-0 z-50 overflow-hidden";
	const flights = Array.from({ length: PIECES }, (_, i) => {
		const piece = document.createElement("i");
		piece.className = `absolute size-2.5 ${i % 3 ? "rounded-[2px]" : "rounded-full"}`;
		piece.style.left = `${box.left + box.width / 2}px`;
		piece.style.top = `${top}px`;
		piece.style.background = `var(--party-${(i % COLORS) + 1})`;
		layer.append(piece);
		const x = (Math.random() - 0.5) * 760;
		const up = room * (0.2 + Math.random() * 0.8);
		const spin = (Math.random() - 0.5) * 1400;
		return piece.animate(
			[
				{ transform: "translate(0, 0) scale(0.6)", easing: "ease-out" },
				{
					transform: `translate(${x * 0.7}px, ${-up}px) rotateX(${spin / 2}deg) rotate(${spin / 2}deg)`,
					easing: "ease-in",
					offset: 0.32,
				},
				{
					transform: `translate(${x}px, ${380 - up}px) rotateX(${spin}deg) rotate(${spin}deg)`,
					opacity: 0,
				},
			],
			{ duration: 1300 + Math.random() * 700, fill: "forwards" },
		).finished;
	});
	document.body.append(layer);
	void Promise.allSettled(flights).then(() => layer.remove());
}
