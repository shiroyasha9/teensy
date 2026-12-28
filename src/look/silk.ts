import { pull, spring } from "@/ui/spring";
import type { Wallpaper } from "./look";

/**
 * The cloth the wallpapers are pictures of: how its folds lie, and its colours from shadow to light.
 * The pictures in public/walls are this shader at 2560 × 1600, so the cloth can take over from one and hand back to another.
 */
const CLOTHS: Record<
	Wallpaper,
	{ seed: number; scale: number; turn: number; colors: string[] }
> = {
	dusk: {
		seed: 7.1,
		scale: 0.9,
		turn: 0.6,
		colors: ["#070814", "#1a1650", "#5a35c8", "#e0669a", "#ffd9c9"],
	},
	ember: {
		seed: 2.3,
		scale: 1,
		turn: -0.55,
		colors: ["#12060a", "#4a0f12", "#c2321a", "#ff8a4c", "#ffe0c2"],
	},
	lagoon: {
		seed: 11.4,
		scale: 1.05,
		turn: -0.4,
		colors: ["#03100f", "#063c42", "#0f8a86", "#7fd9b4", "#fff0c4"],
	},
	mist: {
		seed: 4.6,
		scale: 0.85,
		turn: 0.45,
		colors: ["#c3a3a6", "#e6bfb4", "#f7d3bf", "#fdeadd", "#ffffff"],
	},
};
const PICTURE = [2560, 1600];
/** How many colour changes can be on their way at once, for someone who clicks through all of them. */
const DYES = 4;

const VERTEX = `#version 300 es
void main() {
	vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.;
	gl_Position = vec4(p, 0, 1);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 view, picture;
uniform vec4 wave; // where each of the waves that fold the cloth is
uniform vec2 pose; // scale and turn
uniform vec3 colors[${(DYES + 1) * 5}];
uniform float spread[${DYES}];

float height(vec2 q) {
	for (int i = 0; i < 4; i++) {
		float f = float(i);
		q += vec2(sin(q.y * 1.15 + wave.x + f * 1.7), cos(q.x * .95 + wave.y + f * 2.1)) * .62 / (1. + f * .55);
	}
	float crest = 1. - abs(sin(q.x * .8 + q.y * 1.1 + wave.w));
	return sin(q.x * 1.55 + q.y * .8 + wave.x) * .62 + sin(q.x * .7 - q.y * 1.35 + wave.z) * .38 + pow(crest, 5.) * .42;
}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 dyed(int dye, float tone, float shine, float rim) {
	float t = clamp(tone, 0., 1.) * 4.;
	int i = int(min(floor(t), 3.)), at = dye * 5;
	vec3 c = mix(colors[at + i], colors[at + i + 1], smoothstep(0., 1., t - float(i)));
	return mix(c + colors[at + 3] * shine * .32, colors[at + 2], rim * .22);
}
void main() {
	// The part of the picture that object-fit: cover shows here.
	float zoom = max(view.x / picture.x, view.y / picture.y);
	vec2 at = (gl_FragCoord.xy - .5 * view) / zoom;
	vec2 p = at / picture.y * pose.x * 2.6;
	p = mat2(cos(pose.y), -sin(pose.y), sin(pose.y), cos(pose.y)) * p;
	float e = .004, h = height(p);
	vec2 slope = vec2(height(p + vec2(e, 0.)) - h, height(p + vec2(0., e)) - h) / e;
	vec3 n = normalize(vec3(-slope * .62, 1.)), light = normalize(vec3(-.55, .7, .55));
	float tone = clamp(dot(n, light), 0., 1.) * .72 + h * .13 + .02;
	float shine = pow(clamp(dot(reflect(-light, n), vec3(0, 0, 1)), 0., 1.), 22.);
	float rim = pow(1. - n.z, 1.6);
	vec3 c = dyed(0, tone, shine, rim);
	// A new colour soaks in from the top left, and runs ahead along the raised folds.
	float reach = clamp(dot(at / picture, vec2(.55, -.55)) + .5 - h * .16, 0., 1.);
	for (int i = 0; i < ${DYES}; i++) {
		if (spread[i] > 0.) c = mix(c, dyed(i + 1, tone, shine, rim), smoothstep(0., .45, spread[i] * 1.45 - reach));
	}
	vec2 v = at / picture;
	c *= 1. - dot(v, v) * .55;
	c += (grain(floor(at + .5 * picture)) - .5) * .022;
	color = vec4(pow(max(c, 0.), vec3(1.02)), 1.);
}`;

const CIRCLE = Math.PI * 2;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => t * t * (3 - 2 * t);

const colorsOf = (name: Wallpaper) =>
	CLOTHS[name].colors.flatMap((hex) =>
		[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255),
	);
/** The numbers that move: four waves, then scale and turn. */
const foldsOf = (name: Wallpaper) => {
	const { seed, scale, turn } = CLOTHS[name];
	return [seed, seed * 1.3, seed * 2, seed * 0.7, scale, turn];
};
/** How often a wave repeats. The last one is the crest, which looks the same after half a turn. */
const PERIODS = [CIRCLE, CIRCLE, CIRCLE, CIRCLE / 2];

const DYE_MS = 1300;
/** How far back each of the folds lies on the start picture. */
const BACK = [1.5, 1.1, 1.6, 0.9, -0.08, 0.14];
const STIFFNESS = 26;
/** The glide from the start picture is slow. */
const GLIDE = 3;
/** This close to its place, a fold that glides no longer seems to move. */
const NEAR = 0.006;

/** The cloth is soft, so it needs no more than this to look sharp while it moves. */
const MOST_PIXELS = 1600;
/** Made this small, laid over itself at these steps and stretched again, it is about as soft as the soft pictures. */
const SOFT_WIDTH = 160;
const SMEARS = [4, 2, 1].flatMap((d) => [
	[d, 0],
	[-d, 0],
	[0, d],
	[0, -d],
]);

export type Silk = NonNullable<ReturnType<typeof hangSilk>>;

/** Hangs the cloth on `canvas` as in the picture of `name`, or in its start picture. Null without WebGL2. */
export function hangSilk(
	canvas: HTMLCanvasElement,
	name: Wallpaper,
	atStart: boolean,
	onStill: () => void,
) {
	const paint = painter(canvas);
	const soft = document.createElement("canvas");
	const pen = soft.getContext("2d");
	if (!paint) {
		return null;
	}
	const folds = foldsOf(name).map((fold, i) =>
		spring(atStart ? fold - (BACK[i] ?? 0) : fold),
	);
	let base = colorsOf(name);
	let dyes: { colors: number[]; since: number }[] = [];
	let frame = 0;
	let before = 0;
	let stiffness = STIFFNESS;

	let fitted = "";
	const fit = () => {
		fitted = `${innerWidth} ${innerHeight}`;
		const scale = Math.min(1, MOST_PIXELS / Math.max(innerWidth, innerHeight));
		canvas.width = innerWidth * scale;
		canvas.height = innerHeight * scale;
		soft.width = SOFT_WIDTH;
		soft.height = (SOFT_WIDTH * innerHeight) / innerWidth;
		if (pen) {
			pen.imageSmoothingQuality = "high";
		}
	};
	const draw = (now: number) => {
		if (fitted !== `${innerWidth} ${innerHeight}`) {
			fit();
		}
		const seconds = Math.min(0.05, (now - before) / 1000);
		// The least that keeps a fold from swinging past its goal.
		const drag = 2 * Math.sqrt(stiffness);
		const settled = folds.map(
			(f) =>
				pull(f, seconds, stiffness, drag) ||
				(stiffness === GLIDE && Math.abs(f.to - f.at) < NEAR),
		);
		before = now;
		const spread = dyes.map((d) => ease(clamp((now - d.since) / DYE_MS)));
		// What has soaked through hides everything before it.
		const done = spread.lastIndexOf(1);
		base = dyes[done]?.colors ?? base;
		dyes = dyes.slice(done + 1);
		paint(
			folds.map((f) => f.at),
			[base, ...dyes.map((d) => d.colors)],
			spread.slice(done + 1),
		);
		if (pen) {
			pen.globalAlpha = 1;
			pen.drawImage(canvas, 0, 0, soft.width, soft.height);
			// Without this the sharp folds show as stairs. Safari has no blur for a canvas.
			pen.globalAlpha = 0.4;
			for (const [x = 0, y = 0] of SMEARS) {
				pen.drawImage(soft, x, y);
			}
		}
		const still = !dyes.length && settled.every(Boolean);
		frame = still ? 0 : requestAnimationFrame(draw);
		if (still) {
			onStill();
		}
	};
	/** Sends the folds to where they lie on a wallpaper. */
	const fold = (to: Wallpaper) => {
		for (const [i, place] of foldsOf(to).entries()) {
			const [one, period] = [folds[i], PERIODS[i]];
			if (one) {
				// The short way round, so that the folds slide and do not race.
				const turns = period ? Math.round((place - one.at) / period) : 0;
				one.to = place - turns * (period ?? 0);
			}
		}
	};
	const go = () => {
		if (!frame) {
			before = performance.now();
			draw(before);
		}
	};
	return {
		/** What the cloth is drawn on. */
		pictures: { sharp: canvas, soft },
		/** Starts towards another wallpaper from wherever the cloth is. False when the browser took WebGL away. */
		moveTo(next: Wallpaper) {
			if (canvas.getContext("webgl2")?.isContextLost()) {
				return false;
			}
			stiffness = STIFFNESS;
			fold(next);
			if (dyes.length === DYES) {
				base = dyes.shift()?.colors ?? base;
			}
			dyes.push({ colors: colorsOf(next), since: performance.now() });
			go();
			return true;
		},
		/** Lets the folds of the start picture glide to where they stay. */
		glide() {
			stiffness = GLIDE;
			fold(name);
			go();
		},
		stop() {
			cancelAnimationFrame(frame);
			frame = 0;
		},
	};
}

/** Compiles the shader. The function it gives draws one frame. */
function painter(canvas: HTMLCanvasElement) {
	const gl = canvas.getContext("webgl2", {
		alpha: false,
		// The glass copies the canvas after it was drawn.
		preserveDrawingBuffer: true,
	});
	const program = gl?.createProgram();
	if (!(gl && program)) {
		return null;
	}
	for (const [type, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = gl.createShader(type);
		if (shader) {
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			gl.attachShader(program, shader);
		}
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		return null;
	}
	gl.useProgram(program);
	const at = (name: string) => gl.getUniformLocation(program, name);
	const uniforms = {
		view: at("view"),
		wave: at("wave"),
		pose: at("pose"),
		colors: at("colors"),
		spread: at("spread"),
	};
	gl.uniform2fv(at("picture"), PICTURE);
	return (folds: number[], colors: number[][], spread: number[]) => {
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(uniforms.view, canvas.width, canvas.height);
		gl.uniform4fv(uniforms.wave, folds.slice(0, 4));
		gl.uniform2fv(uniforms.pose, folds.slice(4));
		gl.uniform3fv(uniforms.colors, colors.flat());
		gl.uniform1fv(
			uniforms.spread,
			Array.from({ length: DYES }, (_, i) => spread[i] ?? 0),
		);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
}
