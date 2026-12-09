import { describe, expect, it } from 'vitest';
import { isStaleProjectDir, LEGACY_MAX_AGE_MS, ownerPid } from '../../src/core/stale.ts';

const alive = () => true;
const dead = () => false;
const day = LEGACY_MAX_AGE_MS;

describe('ownerPid', () => {
	it('reads the PID from the name', () => {
		expect(ownerPid('quarto-mcp-4242-AbC123')).toBe(4242);
	});

	it('returns undefined without a PID', () => {
		expect(ownerPid('quarto-mcp-AbC123')).toBeUndefined();
		expect(ownerPid('other-4242-x')).toBeUndefined();
	});
});

describe('isStaleProjectDir', () => {
	it('removes a directory whose owner is gone', () => {
		expect(isStaleProjectDir({ name: 'quarto-mcp-1-x', ageMs: 0, isAlive: dead })).toBe(true);
	});

	it('keeps a directory whose owner runs', () => {
		expect(isStaleProjectDir({ name: 'quarto-mcp-1-x', ageMs: day * 9, isAlive: alive })).toBe(
			false,
		);
	});

	it('removes an old directory without a PID', () => {
		expect(isStaleProjectDir({ name: 'quarto-mcp-AbC', ageMs: day + 1, isAlive: alive })).toBe(
			true,
		);
	});

	it('keeps a recent directory without a PID', () => {
		expect(isStaleProjectDir({ name: 'quarto-mcp-AbC', ageMs: day, isAlive: alive })).toBe(false);
	});

	it('never touches a foreign name', () => {
		expect(isStaleProjectDir({ name: 'other', ageMs: day * 9, isAlive: dead })).toBe(false);
		expect(isStaleProjectDir({ name: 'quarto-mcp-', ageMs: day * 9, isAlive: dead })).toBe(false);
	});
});
