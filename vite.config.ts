import mdx from "@mdx-js/rollup";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

const DAY = "public, max-age=86400, stale-while-revalidate=604800";

export default defineConfig({
	server: { port: 3000, strictPort: true },
	resolve: { tsconfigPaths: true },
	plugins: [
		{ enforce: "pre", ...mdx() },
		tailwindcss(),
		tanstackStart(),
		nitro({
			routeRules: {
				"/**": {
					headers: {
						"content-security-policy":
							"frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
						"x-content-type-options": "nosniff",
						"referrer-policy": "strict-origin-when-cross-origin",
						"permissions-policy": "camera=(), microphone=(), geolocation=()",
					},
				},
				"/walls/**": { headers: { "cache-control": DAY } },
				"/icon.png": { headers: { "cache-control": DAY } },
			},
		}),
		viteReact(),
		babel({ presets: [reactCompilerPreset()] }),
	],
});
