/** A number on its way to another one. */
export type Spring = { at: number; speed: number; to: number };

export const spring = (at: number): Spring => ({ at, speed: 0, to: at });

/** Moves it on by `seconds`, in small steps so that it stays stable. True once it is there and still. */
export function pull(
	s: Spring,
	seconds: number,
	stiffness: number,
	drag: number,
) {
	for (let left = seconds; left > 0; left -= 0.008) {
		const step = Math.min(left, 0.008);
		s.speed += (stiffness * (s.to - s.at) - drag * s.speed) * step;
		s.at += s.speed * step;
	}
	return Math.abs(s.to - s.at) < 0.002 && Math.abs(s.speed) < 0.02;
}
