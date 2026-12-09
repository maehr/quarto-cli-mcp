import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

const specs = read('SPECS.md');

/** The five tools that `src/server.ts` registers. `test/server.test.ts` checks the same list. */
const TOOLS = [
	'quarto_create_project',
	'quarto_defaults_get',
	'quarto_defaults_set',
	'quarto_inspect',
	'quarto_render',
];

const section = (heading: string): string => {
	const start = specs.indexOf(`\n${heading}\n`);
	expect(start, `SPECS.md lacks "${heading}"`).toBeGreaterThan(-1);
	const end = specs.indexOf('\n## ', start + 1);
	return specs.slice(start, end === -1 ? undefined : end);
};

describe('SPECS.md', () => {
	it('lists exactly the registered tools', () => {
		const listed = [...section('## Tools').matchAll(/^- `(\w+)`$/gm)].map((m) => m[1]);

		expect(listed.sort()).toEqual(TOOLS);
	});

	it('has one section per tool', () => {
		for (const tool of TOOLS) {
			expect(specs).toContain(`\n## \`${tool}\`\n`);
		}
	});

	it('keeps the Limits heading that README.md links to', () => {
		expect(specs).toContain('\n### Limits\n');
		expect(read('README.md')).toContain('SPECS.md#limits');
	});
});
