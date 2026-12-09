import { lstat, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isIgnoredPath } from '../core/paths.ts';
import type { FileStat, Snapshot } from '../core/snapshot.ts';
import { isStaleProjectDir } from '../core/stale.ts';

/** Create an empty temporary directory to hold one Quarto project. The name carries the owner PID. */
export const makeProjectDir = (): Promise<string> =>
	mkdtemp(path.join(os.tmpdir(), `quarto-mcp-${process.pid}-`));

export const removeDir = (dir: string): Promise<void> => rm(dir, { recursive: true, force: true });

/** Report whether a process runs. `EPERM` means it runs under another user. */
export const isProcessAlive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (cause) {
		return (cause as NodeJS.ErrnoException).code !== 'ESRCH';
	}
};

/**
 * Remove project directories that a crashed server left behind. Return the removed names.
 *
 * A failure on one entry is skipped, because a shared temporary directory can hold entries
 * that this process may not read or remove.
 */
export const sweepStaleProjectDirs = async (
	root: string = os.tmpdir(),
	now: number = Date.now(),
	isAlive: (pid: number) => boolean = isProcessAlive,
): Promise<readonly string[]> => {
	const removed: string[] = [];
	for (const name of await readdir(root)) {
		try {
			const full = path.join(root, name);
			const info = await lstat(full);
			if (!info.isDirectory() || !isStaleProjectDir({ name, ageMs: now - info.mtimeMs, isAlive })) {
				continue;
			}
			await removeDir(full);
			removed.push(name);
		} catch {
			// Skip an entry that vanished or that this process may not touch.
		}
	}
	return removed;
};

/** Write one UTF-8 text file, creating parent directories as needed. */
export const writeTextFile = async (absolutePath: string, content: string): Promise<void> => {
	await mkdir(path.dirname(absolutePath), { recursive: true });
	await writeFile(absolutePath, content, 'utf8');
};

/**
 * Walk the project and record each file's size and modification time.
 *
 * Paths under `.quarto/` are skipped during the walk rather than filtered afterwards, because
 * that directory can hold a large cache and reading it would cost time for a result the
 * client never sees.
 */
export const snapshotTree = async (root: string): Promise<Snapshot> => {
	const entries = new Map<string, FileStat>();

	const walk = async (dir: string, prefix: string): Promise<void> => {
		const found = await readdir(dir, { withFileTypes: true });
		await Promise.all(
			found.map(async (entry) => {
				const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
				if (isIgnoredPath(relative)) {
					return;
				}
				const absolute = path.join(dir, entry.name);
				if (entry.isDirectory()) {
					await walk(absolute, relative);
					return;
				}
				// A symbolic link is recorded by its own metadata, never followed.
				if (!entry.isFile()) {
					return;
				}
				const info = await stat(absolute);
				entries.set(relative, { size: info.size, mtimeMs: info.mtimeMs });
			}),
		);
	};

	await walk(root, '');
	return entries;
};
