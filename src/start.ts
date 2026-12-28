import {
	createCsrfMiddleware,
	createMiddleware,
	createStart,
} from "@tanstack/react-start";

// Start only adds this by itself when there is no start.ts.
const csrf = createCsrfMiddleware({
	filter: (ctx) => ctx.handlerType === "serverFn",
});

// A database error holds the query and its values. Visitors get this message instead.
const hideErrors = createMiddleware({ type: "function" }).server(
	async ({ next }) => {
		try {
			return await next();
		} catch (error) {
			console.error(error);
			throw new Error("Teensy has a problem. Try again in a moment.");
		}
	},
);

export const startInstance = createStart(() => ({
	requestMiddleware: [csrf],
	functionMiddleware: [hideErrors],
}));
