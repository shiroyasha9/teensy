export const SHORTEST_NAME = 3;
export const LONGEST_NAME = 30;
export const SHORTEST_PASSWORD = 8;
export const LONGEST_PASSWORD = 128;
/** Every account needs an address. Someone without Google gets one here, where no real one can be. */
export const NO_ADDRESS = "@username.invalid";

export const FRESH_MINUTES = 10;
/** Someone who signed in just now has shown who they are. An open session alone does not show that. */
export const isFresh = (signedInAt: number) =>
	Date.now() - signedInAt < FRESH_MINUTES * 60_000;

/** What is wrong with the name of a new account, or "" when it is fine. */
export function usernameProblem(name: string) {
	if (name.length < SHORTEST_NAME) {
		return `Use at least ${SHORTEST_NAME} characters for your username`;
	}
	if (name.length > LONGEST_NAME) {
		return `Use at most ${LONGEST_NAME} characters for your username`;
	}
	return /^[\w.-]+$/.test(name)
		? ""
		: "Use only letters, numbers, dots, - and _ in your username";
}

export const PASSWORD_HINT = `At least ${SHORTEST_PASSWORD} characters`;
export function passwordProblem(password: string) {
	if (password.length < SHORTEST_PASSWORD) {
		return `Use at least ${SHORTEST_PASSWORD} characters for your password`;
	}
	return password.length > LONGEST_PASSWORD
		? `Use at most ${LONGEST_PASSWORD} characters for your password`
		: "";
}
