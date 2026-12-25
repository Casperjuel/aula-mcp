import { describe, expect, test } from 'bun:test';
import { silentLogger } from '@aula-mcp/aula-auth';
import type { AulaClient } from '@aula-mcp/aula-client';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { AulaContext } from './aula-context.ts';
import { buildDiscoverManifest } from './discover.ts';
import { createMcpApp } from './setup.ts';

async function connect() {
  const app = createMcpApp({ logger: silentLogger });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0.0.0' });
  await Promise.all([app.mcp.connect(serverSide), client.connect(clientSide)]);
  return {
    client,
    async close() {
      await client.close();
      app.context.dispose();
    },
  };
}

/** Just enough of AulaContext for buildDiscoverManifest; fictional data. */
function pageWith(widgets: string[]): AulaContext {
  const now = Math.floor(Date.now() / 1000);
  const fakeClient = {
    currentApiVersion: 22,
    async getProfilesByLogin() {
      return { profiles: [{ id: 1, children: [{ id: 1000, name: 'Child 1' }] }] };
    },
    async getProfileContext() {
      return {
        pageConfiguration: {
          widgetConfigurations: widgets.map((widgetId) => ({ widget: { widgetId } })),
        },
      };
    },
  };
  return {
    record: {
      version: 1 as const,
      username: 'demo',
      tokens: {
        access_token: 'AT',
        refresh_token: 'RT',
        token_type: 'Bearer',
        expires_in: 3600,
        expires_at: now + 3600,
        obtained_at: now,
      },
      saved_at: now,
    },
    async getClient(): Promise<AulaClient> {
      return fakeClient as unknown as AulaClient;
    },
  } as unknown as AulaContext;
}

describe('server instructions', () => {
  test('carry the same empty-result rule as the manifest and describe detectedWidgets as the school page', async () => {
    const { client, close } = await connect();
    try {
      const text = (client.getInstructions() ?? '').replace(/\s+/g, ' ');
      // The phrases of the rule are checked once, in discover.test.ts; here the
      // instructions must carry the manifest's rule word for word.
      const { pickOne } = (await buildDiscoverManifest(pageWith([]))).usage;
      expect(text).toContain(pickOne.replace(/\s+/g, ' '));
      expect(text).toContain(
        'shows what the school has put on its Aula page, not what a provider can deliver',
      );
      expect(text).not.toContain('Never call ugeplan tools');
    } finally {
      await close();
    }
  });

  test('every tool named in discover capabilities is a registered tool', async () => {
    const { client, close } = await connect();
    try {
      const registered = new Set((await client.listTools()).tools.map((t) => t.name));
      expect(registered.size).toBeGreaterThan(0);
      for (const widgets of [[], ['0023'], ['0001', '0004', '0023', '0062', '0128', '0142']]) {
        const m = await buildDiscoverManifest(pageWith(widgets));
        for (const cap of Object.values(m.capabilities)) {
          for (const tool of cap.tools) expect(registered).toContain(tool);
        }
      }
    } finally {
      await close();
    }
  });
});
