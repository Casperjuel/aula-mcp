/**
 * Optional shared-secret check for the MCP HTTP endpoints.
 *
 * When AULA_MCP_TOKEN is set, `/mcp` and `/sse` require it, either as
 * `Authorization: Bearer <token>` or as a `?token=<token>` query parameter.
 * The query form exists because some clients (Home Assistant's MCP
 * integration among them) only let you enter a URL. `/messages` is not
 * checked: it is addressed by the random sessionId that only an
 * authenticated `/sse` caller receives.
 */

import { timingSafeEqual } from 'node:crypto';

/** Returns the configured token, or undefined when auth is disabled. */
export function resolveMcpToken(env: Record<string, string | undefined>): string | undefined {
  const token = env.AULA_MCP_TOKEN?.trim();
  return token ? token : undefined;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** True when the request carries the expected token (or auth is disabled). */
export function isMcpRequestAuthorized(request: Request, expected: string | undefined): boolean {
  if (!expected) return true;
  const header = request.headers.get('authorization');
  if (header) {
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (match?.[1] && safeEqual(match[1].trim(), expected)) return true;
  }
  const query = new URL(request.url).searchParams.get('token');
  return query !== null && safeEqual(query, expected);
}
