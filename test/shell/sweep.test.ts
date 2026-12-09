import { mkdir, mkdtemp, readdir, rm, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEGACY_MAX_AGE_MS } from '../../src/core/stale.ts';
import {
	isProcessAlive,
	makeProjectDir,
	removeDir,
	sweepStaleProjectDirs,
} from '../../src/shell/files.ts';

let root: string;

beforeEach(async () => {
	root = await mkdtemp(path.join(os.tmpdir(), 'sweep-test-'));
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe('sweepStaleProjectDirs', () => {
	it('removes a dead owner and keeps a live one, a recent legacy dir, and a foreign dir', async () => {
		const names = ['quarto-mcp-111-a', 'quarto-mcp-222-b', 'quarto-mcp-legacy', 'unrelated'];
		for (const name of names) {
			await mkdir(path.join(root, name));
		}

		const removed = await sweepStaleProjectDirs(root, Date.now(), (pid) => pid === 222);

		expect(removed).toEqual(['quarto-mcp-111-a']);
		expect((await readdir(root)).sort()).toEqual([
			'quarto-mcp-222-b',
			'quarto-mcp-legacy',
			'unrelated',
		]);
	});

	it('removes an old legacy dir', async () => {
		const dir = path.join(root, 'quarto-mcp-legacy');
		await mkdir(dir);
		const old = new Date(Date.now() - LEGACY_MAX_AGE_MS - 60_000);
		await utimes(dir, old, old);

		expect(await sweepStaleProjectDirs(root)).toEqual(['quarto-mcp-legacy']);
	});

	it('ignores a file with a project name and an entry that vanishes', async () => {
		await mkdir(path.join(root, 'quarto-mcp-1-a'));
		await rm(path.join(root, 'quarto-mcp-1-a'), { recursive: true });
		await import('node:fs/promises').then((fs) =>
			fs.writeFile(path.join(root, 'quarto-mcp-2-f'), ''),
		);

		expect(await sweepStaleProjectDirs(root, Date.now(), () => false)).toEqual([]);
	});
});

describe('isProcessAlive', () => {
	it('sees the current process', () => {
		expect(isProcessAlive(process.pid)).toBe(true);
	});

	it('does not see a PID that no process owns', () => {
		expect(isProcessAlive(2 ** 22 + 12345)).toBe(false);
	});
});

describe('makeProjectDir', () => {
	it('puts the owner PID in the name', async () => {
		const dir = await makeProjectDir();
		try {
			expect(path.basename(dir)).toMatch(new RegExp(`^quarto-mcp-${process.pid}-`));
		} finally {
			await removeDir(dir);
		}
	});
});
