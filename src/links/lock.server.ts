import { hashPassword } from "better-auth/crypto";

/** The columns that lock a link. The old app only looks at `password`, so noise in it keeps the link locked there too. */
export const lockWith = async (password: string) => ({
	passwordHash: await hashPassword(password),
	password: crypto.randomUUID(),
});
