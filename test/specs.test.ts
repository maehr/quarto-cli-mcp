import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';
import { parseServerConfig } from '../src/core/config.ts';
import { createServer } from '../src/server.ts';
import { createRegistry } from '../src/shell/registry.ts';
import { cleanupDefaults, tempDefaultsStore } from './support/defaults.ts';

const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

const specs = read('SPECS.md');

afterEach(cleanupDefaults);

describe('SPECS.md', () => {
	it('lists the tools that the server registers', async () => {
		const config = parseServerConfig({});
		if (!config.ok) throw new Error(config.error);
		const server = createServer({
			registry: createRegistry(),
			config: config.value,
			defaults: tempDefaultsStore(),
		});
		const client = new Client({ name: 'test', version: '0.0.0' });
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
		const { tools } = await client.listTools();

		const start = specs.indexOf('\n## Tools\n');
		const listed = [
			...specs.slice(start, specs.indexOf('\n## ', start + 1)).matchAll(/^- `(\w+)`$/gm),
		];

		expect(listed.map((m) => m[1]).sort()).toEqual(tools.map((t) => t.name).sort());
	});

	// README.md links to this anchor. A rename would break the link and no other check would notice.
	it('keeps the Limits heading that README.md links to', () => {
		expect(read('README.md')).toContain('SPECS.md#limits');
		expect(specs).toContain('\n### Limits\n');
	});
});
