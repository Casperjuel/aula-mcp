/**
 * Shared MCP server construction. Both transports (HTTP in `server.ts`,
 * stdio in `server-stdio.ts`) wire the same tool surface, instructions,
 * and AulaContext. Keeping the construction here means only one place
 * to edit when capabilities or instructions change.
 */

import type { Logger } from '@aula-mcp/aula-auth';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AulaContext } from './aula-context.ts';
import { PICK_ONE_RULE } from './discover.ts';
import { registerTools } from './tools.ts';
import { VERSION } from './version.ts';

const INSTRUCTIONS = [
  'This server exposes the Danish school platform Aula to AI agents.',
  '',
  'Workflow:',
  '1. Call `aula.discover` ONCE per session and reuse the manifest. It returns',
  '   children (with names + ids), institutions, the current API version, and',
  '   `detectedWidgets` — the widgets the schools have put on their Aula page.',
  '2. Resolve any kid names mentioned in the user prompt against',
  '   `manifest.children[].name` (case-insensitive, partial — e.g. `luk`',
  "   matches `Lukas`). Use the matching child's `id` for `childIds` and for",
  '   `aula.calendar.events` `profileIds`. Only use `userId` when a tool schema',
  '   explicitly asks for a user/profile user ID.',
  '3. Pick ONE subordinate tool at a time, not many.',
  `   ${PICK_ONE_RULE}`,
  '   `detectedWidgets` shows what the school has put on its Aula page, not what',
  '   a provider can deliver; it is read on every `aula.discover` call.',
  "4. Default time windows: when the user says 'denne uge' / 'this week' use",
  "   `range: 'this_week'`; 'næste uge' → 'next_week'; 'i dag' → 'today'.",
  "   All times are Europe/Copenhagen — don't shift them.",
  "5. Reply in the user's language (Danish if they wrote Danish). Dates as",
  '   `mandag 12. maj`-style, not ISO, unless they ask.',
  '',
  "Never re-call `aula.discover` mid-session unless a tool returns 'children",
  "or widgets unknown' — token refresh is handled server-side, you don't need",
  'to poll for it.',
].join('\n');

export interface McpAppOptions {
  logger: Logger;
  /** Reuse this context instead of creating one. The HTTP server passes one
   *  for all its sessions so they share a single token refresh path, client
   *  and set of caches (and one token-file watcher) rather than one each. */
  context?: AulaContext;
}

export interface McpApp {
  mcp: McpServer;
  context: AulaContext;
}

export function createMcpApp({
  logger,
  context = new AulaContext({ logger }),
}: McpAppOptions): McpApp {
  const mcp = new McpServer(
    {
      name: 'aula-mcp',
      version: VERSION,
    },
    {
      capabilities: { tools: {} },
      instructions: INSTRUCTIONS,
    },
  );
  registerTools(mcp, context);
  return { mcp, context };
}
