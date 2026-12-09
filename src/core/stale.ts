/** Age after which a directory without an owner PID counts as stale. */
export const LEGACY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const OWNED = /^quarto-mcp-(\d+)-[^/]+$/;
const LEGACY = /^quarto-mcp-[^/-][^/]*$/;

/** Return the owner PID that a project directory name carries, or `undefined`. */
export const ownerPid = (name: string): number | undefined => {
	const match = OWNED.exec(name);
	return match?.[1] === undefined ? undefined : Number(match[1]);
};

export type StaleInput = {
	readonly name: string;
	readonly ageMs: number;
	/** Report whether a process with this PID runs. */
	readonly isAlive: (pid: number) => boolean;
};

/**
 * Decide whether a temporary directory is a stale project of this server.
 *
 * A name that does not match the project pattern is never stale: the sweep must not touch
 * a directory that another program owns.
 */
export const isStaleProjectDir = ({ name, ageMs, isAlive }: StaleInput): boolean => {
	const pid = ownerPid(name);
	if (pid !== undefined) {
		return !isAlive(pid);
	}
	return LEGACY.test(name) && ageMs > LEGACY_MAX_AGE_MS;
};
