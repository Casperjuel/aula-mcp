/**
 * Unit tests for AulaContext's own caching, as opposed to tools.test.ts and
 * friends, which fake the whole AulaContext.
 *
 * Every context uses `store: new MemoryTokenStore()`: it has no `filePath`,
 * so watchTokenFile() never touches the real ~/.config/aula-mcp/tokens.json.
 * getClient() is swapped for a fake that returns a new client on "refresh",
 * exactly as the real getClient() builds a new AulaClient once the access
 * token expires.
 */

import { describe, expect, test } from 'bun:test';
import {
  type AulaHttpClient,
  MemoryTokenStore,
  type StoredTokenRecord,
  silentLogger,
  type TokenStore,
} from '@aula-mcp/aula-auth';
import type { AulaClient } from '@aula-mcp/aula-client';
import { AulaContext } from './aula-context.ts';

function contextWithSwappableClient() {
  const context = new AulaContext({ store: new MemoryTokenStore(), logger: silentLogger });
  const widgetTokenCalls: string[] = [];
  const primed: string[] = [];
  const makeClient = (tag: string) =>
    ({
      async getWidgetToken(widgetId: string) {
        widgetTokenCalls.push(`${tag}:${widgetId}`);
        return `widget-token-from-${tag}`;
      },
      async getProfileContext() {
        primed.push(tag);
        return { userId: 4242 };
      },
    }) as unknown as AulaClient;
  let current = makeClient('first');
  context.getClient = async () => current;
  return {
    context,
    widgetTokenCalls,
    primed,
    refresh: (tag: string) => {
      current = makeClient(tag);
    },
  };
}

describe('AulaContext.getWidgetManager — follows the current client (#164)', () => {
  test('the same client keeps the same manager', async () => {
    const { context } = contextWithSwappableClient();
    expect(await context.getWidgetManager()).toBe(await context.getWidgetManager());
  });

  test('after a token refresh, widget tokens come from the new client', async () => {
    // #164: the manager outlived the client it was built with, so every
    // aulaToken.getAulaToken after the first refresh went out on the expired
    // access token and got 403 until restart.
    const { context, widgetTokenCalls, refresh } = contextWithSwappableClient();
    expect(await (await context.getWidgetManager()).get('0029')).toBe('widget-token-from-first');

    refresh('after-refresh');
    expect(await (await context.getWidgetManager()).get('0029')).toBe(
      'widget-token-from-after-refresh',
    );
    expect(widgetTokenCalls).toEqual(['first:0029', 'after-refresh:0029']);
  });
});

describe('AulaContext.getGuardianUserId — primes once per client', () => {
  test('the same client is primed once', async () => {
    const { context, primed } = contextWithSwappableClient();
    expect(await context.getGuardianUserId()).toBe('4242');
    expect(await context.getGuardianUserId()).toBe('4242');
    expect(primed).toEqual(['first']);
  });

  test('a new client after a token refresh is primed again', async () => {
    // getProfileContext also activates the guardian profile for the access
    // token it is called with; a cached id must not skip that for a new token.
    const { context, primed, refresh } = contextWithSwappableClient();
    await context.getGuardianUserId();
    refresh('after-refresh');
    await context.getGuardianUserId();
    expect(primed).toEqual(['first', 'after-refresh']);
  });
});

function recordExpiringIn(seconds: number): StoredTokenRecord {
  const now = Math.floor(Date.now() / 1000);
  return {
    version: 1,
    username: 'demo',
    tokens: {
      access_token: 'AT',
      refresh_token: 'RT',
      token_type: 'Bearer',
      expires_in: 3600,
      expires_at: now + seconds,
      obtained_at: now,
    },
    saved_at: now,
  };
}

/** In-memory store, so a refresh is visible to the next load. */
class MemoryStore implements TokenStore {
  constructor(public record: StoredTokenRecord | null) {}
  async load(): Promise<StoredTokenRecord | null> {
    return this.record;
  }
  async save(record: StoredTokenRecord): Promise<void> {
    this.record = record;
  }
  async clear(): Promise<void> {
    this.record = null;
  }
}

/** Answers the OAuth token endpoint and counts how often it was hit. */
function tokenEndpoint(): AulaHttpClient & { refreshes: number } {
  const http = {
    refreshes: 0,
    async request() {
      http.refreshes++;
      // Let concurrent callers pile up before the refresh resolves.
      await new Promise((r) => setTimeout(r, 10));
      return {
        status: 200,
        headers: {},
        body: JSON.stringify({
          access_token: `AT${http.refreshes}`,
          refresh_token: `RT${http.refreshes}`,
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      };
    },
  };
  return http as unknown as AulaHttpClient & { refreshes: number };
}

function contextWith(record: StoredTokenRecord | null) {
  const store = new MemoryStore(record);
  const http = tokenEndpoint();
  const context = new AulaContext({ store, http, logger: silentLogger });
  return { store, http, context };
}

describe('AulaContext.refreshIfExpiringWithin', () => {
  test('no stored login resolves to false instead of throwing', async () => {
    const { context, http } = contextWith(null);
    expect(await context.refreshIfExpiringWithin(900)).toBe(false);
    expect(http.refreshes).toBe(0);
    context.dispose();
  });

  test('leaves a token with more than the window left alone', async () => {
    const { context, http } = contextWith(recordExpiringIn(3000));
    expect(await context.refreshIfExpiringWithin(900)).toBe(false);
    expect(http.refreshes).toBe(0);
    context.dispose();
  });

  test('renews inside the window and swaps the cached client', async () => {
    const { context, http, store } = contextWith(recordExpiringIn(600));
    const before = await context.getClient();
    expect(await context.refreshIfExpiringWithin(900)).toBe(true);
    expect(http.refreshes).toBe(1);
    expect(store.record?.tokens.access_token).toBe('AT1');
    expect(await context.getClient()).not.toBe(before);
    context.dispose();
  });

  test('shares a refresh already in flight from a tool call', async () => {
    // Expired, so the tool call's getClient() refreshes.
    const { context, http } = contextWith(recordExpiringIn(30));
    const [, renewed] = await Promise.all([
      context.getClient(),
      context.refreshIfExpiringWithin(900),
    ]);
    // One refresh, reused by the keep-alive; the new token is fresh again.
    expect(http.refreshes).toBe(1);
    expect(renewed).toBe(false);
    context.dispose();
  });
});
