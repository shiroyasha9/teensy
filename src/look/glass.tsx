import { LiquidGlass } from "apple-liquid-glass-webgl";
import {
	type ReactNode,
	type RefObject,
	useEffect,
	useEffectEvent,
	useRef,
} from "react";
import { followWallpaper, painter, pictureReady } from "./behind-glass";
import type { Frost } from "./look";
import { useLook } from "./look-provider";

type Kind = "window" | "pane" | "tile";

/** Blur in px, on the sharp or the already softened wallpaper. The window is the thickest glass, the tiles are the clearest. */
const BLUR: Record<Frost, Record<Kind, { soft?: boolean; px: number }>> = {
	clear: { window: { px: 20 }, pane: { px: 10 }, tile: { px: 3 } },
	soft: { window: { soft: true, px: 12 }, pane: { px: 26 }, tile: { px: 9 } },
	frosted: {
		window: { soft: true, px: 44 },
		pane: { soft: true, px: 16 },
		tile: { px: 22 },
	},
};

const EDGE = {
	window: {
		refraction: 40,
		edgeReach: 0.05,
		edgeWidth: 0.06,
		dispersion: 1,
		rim: 0.14,
		reflection: 0.2,
		highlight: 0.16,
		echo: 0.1,
	},
	pane: {
		refraction: 60,
		edgeReach: 0.09,
		edgeWidth: 0.09,
		dispersion: 1.4,
		rim: 0.16,
		reflection: 0.25,
		highlight: 0.2,
		echo: 0.12,
	},
	tile: {
		refraction: 96,
		edgeReach: 0.34,
		edgeWidth: 0.34,
		dispersion: 2.6,
		rim: 0.36,
		reflection: 0.5,
		highlight: 0.42,
		echo: 0.3,
	},
} satisfies Record<Kind, object>;

function options(kind: Kind, frost: Frost) {
	const { soft, px } = BLUR[frost][kind];
	return {
		backdrop: painter(soft ? "soft" : "sharp"),
		tint: 0,
		material: {
			...EDGE[kind],
			hairline: 0,
			backdropBlur: px,
			body: 0.3,
			absorption: 0.2,
		},
		...(kind === "tile" && { targets: ".glass-tile" }),
	};
}

function useGlass(ref: RefObject<HTMLElement | null>, kind: Kind, off = false) {
	const { frost } = useLook().look;
	const glass = useRef<LiquidGlass>(null);
	const start = useEffectEvent(() => {
		// Without WebGL the blurred wallpaper of styles.css stays.
		if (!(ref.current && LiquidGlass.isSupported())) {
			return undefined;
		}
		glass.current = new LiquidGlass(ref.current, options(kind, frost));
		return followWallpaper(glass.current);
	});
	useEffect(() => {
		if (off) {
			return undefined;
		}
		let gone = false;
		let leave: (() => void) | undefined;
		void pictureReady.then(() => {
			if (!gone) {
				leave = start();
			}
		});
		return () => {
			gone = true;
			leave?.();
			glass.current?.destroy();
			glass.current = null;
		};
	}, [off]);
	useEffect(() => {
		glass.current?.update(options(kind, frost));
	}, [kind, frost]);
}

export function Glass({
	kind,
	off,
}: {
	kind: "window" | "pane";
	/** Leaves only the plain layer, for the styles to do with as they like. */
	off?: boolean;
}) {
	const box = useRef<HTMLDivElement>(null);
	useGlass(box, kind, off);
	return (
		<div
			ref={box}
			data-kind={kind}
			aria-hidden="true"
			className="glass-surface"
		/>
	);
}

/** Draws every .glass-tile inside it on one canvas. */
export function GlassTiles({ children }: { children: ReactNode }) {
	const box = useRef<HTMLDivElement>(null);
	useGlass(box, "tile");
	return (
		<div ref={box} className="relative isolate">
			{children}
		</div>
	);
}
