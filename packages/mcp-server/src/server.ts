/**
 * Hono + MCP Streamable HTTP server. Runs on Bun.
 *
 * Routes:
 *   POST /mcp             — MCP JSON-RPC requests (Streamable HTTP transport)
 *   GET  /mcp             — Streamable HTTP SSE channel
 *   DELETE /mcp           — session close
 *   GET  /sse             — Legacy MCP SSE transport (Home Assistant's MCP
 *                           client integration speaks this dialect)
 *   POST /messages        — Client→server channel for the /sse session,
 *                           selected by ?sessionId=… query param
 *   GET  /healthz         — liveness probe
 *
 * For stdio transport (e.g. spawn-by-agent-runtime use cases like Claude
 * Desktop, Cursor, Cline), see `server-stdio.ts` — same tool surface,
 * different transport.
 *
 * Env:
 *   AULA_MCP_PORT             — port to bind for MCP traffic (default 7878)
 *   AULA_MCP_HOST             — interface to bind (default 127.0.0.1)
 *   AULA_MCP_DIR              — config dir (default ~/.config/aula-mcp)
 *   AULA_MCP_KEY              — encryption key for the token store
 *   AULA_MCP_RAW=1            — enable the aula.raw_request escape hatch
 *   AULA_MCP_WRITE=1          — enable write tools (aula.presence.set_template);
 *                               the server is read-only without it
 *   AULA_MCP_LOG=1            — verbose console logs from auth/client layers
 *   AULA_MCP_TRACE_FILE       — append every HTTP exchange as one redacted JSONL
 *                               line to this file (created 0600; same redaction
 *                               as `aula login --debug`). Off by default; an
 *                               unusable path refuses to start. HTTP server
 *                               only; server-stdio.ts ignores it.
 *   AULA_MCP_TOKEN            — shared secret required on /mcp and /sse, as
 *                               `Authorization: Bearer <token>` or `?token=`.
 *                               Unset = no auth (fine on loopback only).
 *   AULA_MCP_ALLOW_REMOTE=1   — allow binding to non-loopback addresses (refuses
 *                               by default; the server is single-user and any
 *                               peer with /mcp access can drive your tokens)
 *   AULA_MCP_SSE_MAX_SESSIONS  — max concurrent legacy /sse sessions before new
 *                                GET /sse requests get 503'd (default 16)
 *   AULA_MCP_SSE_IDLE_MS       — evict /sse sessions idle for >this many ms
 *                                (default 300_000 = 5 min)
 *   AULA_MCP_HTTP_MAX_SESSIONS — max concurrent /mcp sessions (default 16).
 *                                When full, a new initialize evicts the least
 *                                recently active idle session; 503 only if
 *                                every session has a request in flight.
 *   AULA_MCP_HTTP_IDLE_MS      — evict /mcp sessions idle for >this many ms
 *                                (default 300_000 = 5 min)
 *   AULA_MCP_INGRESS_PORT     — if set, also boots the in-addon setup/login UI
 *                               on this port (bound to 0.0.0.0 for HA Ingress).
 *                               Default unset; the HA addon sets it to 8099.
 *   AULA_MCP_INGRESS_ALLOW_IPS — comma-separated peer IPs allowed to reach the
 *                               setup UI. The HA addon sets it to Supervisor's
 *                               Ingress proxy (172.30.32.2). Unset = any peer.
 */

import { consoleLogger, silentLogger } from '@aula-mcp/aula-auth';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { Hono, type MiddlewareHandler } from 'hono';
import { streamSSE } from 'hono/streaming';
import { AulaContext } from './aula-context.ts';
import { isMcpRequestAuthorized, resolveMcpToken } from './mcp-auth.ts';
import { pickEvictableSession } from './session-evict.ts';
import { createMcpApp, type McpApp } from './setup.ts';
import { createSetupApp } from './setup-ui.ts';
import { HonoSseTransport } from './sse-transport.ts';
import { startTokenKeepAlive } from './token-keepalive.ts';
import { createHttpTracer, resolveTraceFilePath } from './trace-config.ts';

const PORT = Number(process.env.AULA_MCP_PORT ?? 7878);
const HOST = process.env.AULA_MCP_HOST ?? '127.0.0.1';

const logger = process.env.AULA_MCP_LOG === '1' ? consoleLogger('aula-mcp') : silentLogger;

assertSafeBindAddress(HOST);

// Fail loud at boot on a bad trace path, like assertSafeBindAddress: the
// tracer's writes are fire-and-forget, so a broken path would otherwise drop
// every entry silently.
const TRACE_FILE_PATH = resolveTraceFilePath();
let httpTracer: ReturnType<typeof createHttpTracer>;
try {
  httpTracer = createHttpTracer(TRACE_FILE_PATH);
} catch (err) {
  process.stderr.write(
    `AULA_MCP_TRACE_FILE="${TRACE_FILE_PATH}" is not usable: ${(err as Error).message}\n`,
  );
  process.exit(2);
}
if (httpTracer) {
  logger.info('aula-mcp.trace_file.enabled', { path: TRACE_FILE_PATH });
  // Always on stderr, not only with AULA_MCP_LOG: the trace redacts
  // credentials but keeps every response body, so it is a plaintext copy of
  // messages and children's data that must not be left on by accident.
  process.stderr.write(
    `AULA_MCP_TRACE_FILE is on: ${TRACE_FILE_PATH} receives full Aula responses ` +
      "(messages, children's data) in plaintext. Unset it and delete the file when done.\n",
  );
}

// One AulaContext for every session on both transports. A context owns the
// token refresh (de-duplicated per context), the AulaClient and its caches;
// one per session meant each session refreshed and cached on its own and
// held its own token-file watcher.
const aulaContext = new AulaContext({ logger, ...(httpTracer ? { tracer: httpTracer } : {}) });

// Streamable HTTP transport.
//
// One transport instance represents one MCP session. A client starts a new
// session by POSTing an `initialize` request without an Mcp-Session-Id header.
// The transport then generates a session ID and returns it to the client.
//
// Subsequent requests from that client include Mcp-Session-Id, which we use to
// route the request back to the transport that owns that session.
//
// Previously aula-mcp created one global transport and reused it for every
// client. That meant the first client could initialize successfully, but a
// later client/reconnect would hit the same initialized transport and receive:
//
//   Invalid Request: Server already initialized
//
// Keep each session's McpApp as well as its transport because McpServer.connect()
// binds a server instance to a single transport.

//
// The session map is capped + idle-evicted, for the same reason the legacy
// /sse map is: a client that goes away without sending DELETE /mcp (crash,
// dropped network, a browser tab closed mid-session) leaves its McpApp and
// transport behind forever. onsessionclosed only fires on an orderly close.
interface StreamableHttpSession {
  transport: WebStandardStreamableHTTPServerTransport;
  app: McpApp;
  lastActivityAt: number;
  /** Requests currently being handled; a busy session is never evicted. */
  inFlight: number;
}

const HTTP_MAX_SESSIONS = Math.max(1, Number(process.env.AULA_MCP_HTTP_MAX_SESSIONS ?? 16));
const HTTP_IDLE_MS = Math.max(1_000, Number(process.env.AULA_MCP_HTTP_IDLE_MS ?? 300_000));
const HTTP_SWEEP_INTERVAL_MS = Math.max(1_000, Math.floor(HTTP_IDLE_MS / 4));
const streamableHttpSessions = new Map<string, StreamableHttpSession>();

async function closeHttpSession(sessionId: string, reason: string): Promise<void> {
  const session = streamableHttpSessions.get(sessionId);
  if (!session) return;
  streamableHttpSessions.delete(sessionId);
  try {
    await session.transport.close();
  } catch (err) {
    logger.error('aula-mcp.http.transport_close_error', {
      sessionId,
      reason,
      error: (err as Error).message,
    });
  }
  try {
    await session.app.mcp.close();
  } catch (err) {
    logger.error('aula-mcp.http.mcp_close_error', {
      sessionId,
      reason,
      error: (err as Error).message,
    });
  }
}

// Single sweeper, started once at boot. `unref()` so the interval doesn't keep
// the process alive on its own — shutdown clears it explicitly anyway.
const httpSweeper: ReturnType<typeof setInterval> = setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of streamableHttpSessions) {
    if (now - session.lastActivityAt > HTTP_IDLE_MS) {
      logger.info('aula-mcp.http.session_evicted_idle', {
        sessionId,
        idleMs: now - session.lastActivityAt,
      });
      void closeHttpSession(sessionId, 'idle');
    }
  }
}, HTTP_SWEEP_INTERVAL_MS);
httpSweeper.unref?.();

const app = new Hono();

app.get('/healthz', (c) => c.json({ ok: true, name: 'aula-mcp' }));

// Optional shared secret. /messages is deliberately left out: it is addressed
// by the random sessionId only an authenticated /sse caller receives.
const MCP_TOKEN = resolveMcpToken(process.env);
const requireToken: MiddlewareHandler = async (c, next) => {
  if (!isMcpRequestAuthorized(c.req.raw, MCP_TOKEN)) {
    return c.json({ error: 'unauthorized' }, 401);
  }
  await next();
};
app.use('/mcp', requireToken);
app.use('/sse', requireToken);

async function handleMcp(request: Request): Promise<Response> {
  const sessionId = request.headers.get('mcp-session-id');

  // Existing MCP session: route back to the transport that owns it.
  if (sessionId) {
    const session = streamableHttpSessions.get(sessionId);

    if (!session) {
      return Response.json(
        {
          jsonrpc: '2.0',
          error: {
            code: -32001,
            message: 'Session not found',
          },
          id: null,
        },
        { status: 404 },
      );
    }

    session.lastActivityAt = Date.now();
    session.inFlight++;
    try {
      return await session.transport.handleRequest(request);
    } finally {
      session.inFlight--;
      session.lastActivityAt = Date.now();
    }
  }

  // A request without a session ID can only start a new session.
  //
  // We create a fresh McpApp + transport here. The transport itself validates
  // that the request is a valid MCP initialization request.
  // When the map is full, make room by evicting the least recently active idle
  // session (its client re-initialises on the next 404) rather than refusing
  // the client connecting now. Only answer 503 if every session is busy (#179).
  if (streamableHttpSessions.size >= HTTP_MAX_SESSIONS) {
    const victim = pickEvictableSession(streamableHttpSessions);
    if (victim) {
      logger.info('aula-mcp.http.session_evicted_lru', {
        sessionId: victim,
        active: streamableHttpSessions.size,
        cap: HTTP_MAX_SESSIONS,
      });
      await closeHttpSession(victim, 'lru');
    }
  }
  if (streamableHttpSessions.size >= HTTP_MAX_SESSIONS) {
    logger.warn('aula-mcp.http.session_rejected_cap', {
      active: streamableHttpSessions.size,
      cap: HTTP_MAX_SESSIONS,
    });
    return Response.json(
      {
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: `Too many active MCP sessions (cap ${HTTP_MAX_SESSIONS}). Retry shortly.`,
        },
        id: null,
      },
      { status: 503 },
    );
  }

  let createdSessionId: string | undefined;

  const sessionApp = createMcpApp({ logger, context: aulaContext });

  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    sessionIdGenerator: () => crypto.randomUUID(),

    onsessioninitialized: (newSessionId) => {
      createdSessionId = newSessionId;

      streamableHttpSessions.set(newSessionId, {
        transport,
        app: sessionApp,
        lastActivityAt: Date.now(),
        inFlight: 0,
      });

      logger.info('aula-mcp.http.session_initialized', {
        sessionId: newSessionId,
      });
    },

    onsessionclosed: (closedSessionId) => {
      streamableHttpSessions.delete(closedSessionId);

      logger.info('aula-mcp.http.session_closed', {
        sessionId: closedSessionId,
      });
    },
  });

  await sessionApp.mcp.connect(transport);

  try {
    const response = await transport.handleRequest(request);

    // If initialization failed before a session ID was created, this transport
    // is not stored anywhere and should be cleaned up immediately.
    if (!createdSessionId) {
      try {
        await transport.close();
      } catch {
        // Best-effort cleanup only.
      }

      try {
        await sessionApp.mcp.close();
      } catch {
        // Best-effort cleanup only.
      }
    }

    return response;
  } catch (err) {
    // Initialization failed: make sure the temporary server/transport does not
    // leak resources.
    if (!createdSessionId) {
      try {
        await transport.close();
      } catch {
        // Best-effort cleanup only.
      }

      try {
        await sessionApp.mcp.close();
      } catch {
        // Best-effort cleanup only.
      }
    }

    throw err;
  }
}

app.post('/mcp', (c) => handleMcp(c.req.raw));
app.get('/mcp', (c) => handleMcp(c.req.raw));
app.delete('/mcp', (c) => handleMcp(c.req.raw));

// Legacy MCP SSE transport — for clients that haven't moved to Streamable HTTP
// yet, notably Home Assistant's official `mcp` (client) integration. Each
// GET /sse opens a fresh session: own McpServer instance, own sessionId.
// POSTs to /messages?sessionId=… get routed back to the matching session's
// transport.
//
// The session map is capped + idle-evicted. The MCP server defaults to
// loopback, but the HA addon exposes it on the LAN, so an unbounded map is
// a footgun — a crashed/looping client could pile up sessions indefinitely.
interface SseSession {
  transport: HonoSseTransport;
  app: McpApp;
  lastActivityAt: number;
}
const SSE_MAX_SESSIONS = Math.max(1, Number(process.env.AULA_MCP_SSE_MAX_SESSIONS ?? 16));
const SSE_IDLE_MS = Math.max(1_000, Number(process.env.AULA_MCP_SSE_IDLE_MS ?? 300_000));
const SSE_SWEEP_INTERVAL_MS = Math.max(1_000, Math.floor(SSE_IDLE_MS / 4));
const sseSessions = new Map<string, SseSession>();

async function closeSseSession(sessionId: string, reason: string): Promise<void> {
  const session = sseSessions.get(sessionId);
  if (!session) return;
  sseSessions.delete(sessionId);
  try {
    await session.transport.close();
  } catch (err) {
    logger.error('aula-mcp.sse.transport_close_error', {
      sessionId,
      reason,
      error: (err as Error).message,
    });
  }
  try {
    await session.app.mcp.close();
  } catch (err) {
    logger.error('aula-mcp.sse.mcp_close_error', {
      sessionId,
      reason,
      error: (err as Error).message,
    });
  }
}

// Single sweeper, started once at boot. `unref()` so the interval doesn't
// keep the process alive on its own — the shutdown handler clears it
// explicitly anyway, but unref() is belt-and-braces in case of a bug.
const sseSweeper: ReturnType<typeof setInterval> = setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of sseSessions) {
    if (now - session.lastActivityAt > SSE_IDLE_MS) {
      logger.info('aula-mcp.sse.session_evicted_idle', {
        sessionId,
        idleMs: now - session.lastActivityAt,
      });
      void closeSseSession(sessionId, 'idle');
    }
  }
}, SSE_SWEEP_INTERVAL_MS);
sseSweeper.unref?.();

app.get('/sse', (c) => {
  if (sseSessions.size >= SSE_MAX_SESSIONS) {
    logger.error('aula-mcp.sse.session_rejected_cap', {
      active: sseSessions.size,
      cap: SSE_MAX_SESSIONS,
    });
    return c.json(
      {
        error: 'sse session cap reached',
        active: sseSessions.size,
        cap: SSE_MAX_SESSIONS,
      },
      503,
    );
  }
  return streamSSE(c, async (stream) => {
    const sessionId = crypto.randomUUID();
    const sseTransport = new HonoSseTransport({
      sessionId,
      messageEndpoint: '/messages',
      stream,
      onActivity: () => {
        const s = sseSessions.get(sessionId);
        if (s) s.lastActivityAt = Date.now();
      },
    });
    // McpServer.connect() binds a single transport, so we instantiate a
    // fresh server per SSE connection; the AulaContext is shared.
    const sessionApp = createMcpApp({ logger, context: aulaContext });
    sseSessions.set(sessionId, {
      transport: sseTransport,
      app: sessionApp,
      lastActivityAt: Date.now(),
    });

    const closed = new Promise<void>((resolve) => {
      stream.onAbort(async () => {
        await closeSseSession(sessionId, 'abort');
        resolve();
      });
    });

    try {
      // mcp.connect() calls transport.start(), which writes the spec-required
      // first event (`endpoint`) telling the client where to POST.
      await sessionApp.mcp.connect(sseTransport);
      logger.info('aula-mcp.sse.session_opened', { sessionId });
    } catch (err) {
      logger.error('aula-mcp.sse.connect_failed', {
        sessionId,
        error: (err as Error).message,
      });
      await closeSseSession(sessionId, 'connect_failed');
      return;
    }

    // Hold the SSE stream open until the client disconnects.
    await closed;
    logger.info('aula-mcp.sse.session_closed', { sessionId });
  });
});

app.post('/messages', async (c) => {
  const sessionId = c.req.query('sessionId');
  if (!sessionId) return c.json({ error: 'missing sessionId query parameter' }, 400);
  const session = sseSessions.get(sessionId);
  if (!session) return c.json({ error: 'unknown sessionId' }, 404);
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'invalid JSON body' }, 400);
  }
  session.lastActivityAt = Date.now();
  session.transport.receive(body);
  // The actual JSON-RPC response is delivered over the SSE channel; the POST
  // is just an inbound carrier, so 202 Accepted is the spec-correct ack.
  return c.body(null, 202);
});

// Keep the access token renewed in the background so an idle server doesn't
// let the refresh_token chain go stale. Opt out with AULA_MCP_KEEPALIVE=0.
if (process.env.AULA_MCP_KEEPALIVE !== '0') {
  startTokenKeepAlive({ context: aulaContext, logger });
}

if (!MCP_TOKEN && !['127.0.0.1', '::1', 'localhost'].includes(HOST)) {
  process.stderr.write(
    'WARNING: aula-mcp is reachable from the network without AULA_MCP_TOKEN —\n' +
      "anyone who can reach this port can read your children's Aula data.\n",
  );
}
logger.info('aula-mcp.listening', { host: HOST, port: PORT, auth: MCP_TOKEN ? 'token' : 'none' });
process.stdout.write(`aula-mcp listening on http://${HOST}:${PORT}/mcp (healthz at /healthz)\n`);

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  // MCP's Streamable HTTP transport holds the GET /mcp connection open for
  // SSE; Bun's default 10 s idleTimeout closes it mid-session and prints
  // "request timed out after 10 seconds." Bump to 4 min — long enough for
  // typical client poll cadences, short enough to clean up dead peers.
  idleTimeout: 240,
  fetch: app.fetch,
});

// Optional in-addon setup/login UI. The HA addon sets AULA_MCP_INGRESS_PORT
// to 8099; HA Supervisor proxies its Ingress traffic to that port, giving
// users a one-click login flow inside HA's sidebar. Skipped when unset so
// non-addon deployments (CLI workstation, VPS) don't open an extra port.
let setupServer: ReturnType<typeof Bun.serve> | null = null;
const INGRESS_PORT_RAW = process.env.AULA_MCP_INGRESS_PORT;
if (INGRESS_PORT_RAW) {
  const ingressPort = Number(INGRESS_PORT_RAW);
  if (!Number.isInteger(ingressPort) || ingressPort <= 0) {
    process.stderr.write(`AULA_MCP_INGRESS_PORT="${INGRESS_PORT_RAW}" is not a valid port.\n`);
    process.exit(2);
  }
  const setupApp = createSetupApp({ logger });
  // The setup UI can log out or replace the stored Aula session, so only the
  // Ingress proxy should reach it. Other add-on containers on the Supervisor
  // network can connect to 8099 directly, bypassing HA's login. The add-on sets
  // AULA_MCP_INGRESS_ALLOW_IPS to Supervisor's Ingress address (172.30.32.2);
  // when unset, any peer is allowed (local docker testing).
  const ingressAllow = (process.env.AULA_MCP_INGRESS_ALLOW_IPS ?? '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  setupServer = Bun.serve({
    port: ingressPort,
    // HA Ingress proxies from the Supervisor host *to* this port, so bind on
    // all interfaces — the addon container's network namespace already isolates
    // the port from the LAN unless config.yaml exposes it via `ports:`.
    hostname: '0.0.0.0',
    // Same reason as the MCP server above: the setup UI streams login
    // progress over SSE, and Bun's 10 s default closes it mid-flow. The
    // browser loses the QR refreshes and the login never completes.
    idleTimeout: 240,
    fetch: (req, srv) => {
      if (ingressAllow.length > 0) {
        const peer = srv.requestIP(req)?.address.replace(/^::ffff:/, '');
        if (!peer || !ingressAllow.includes(peer)) {
          logger.warn('aula-mcp.setup_ui.rejected_peer', { peer: peer ?? 'unknown' });
          return new Response('Forbidden', { status: 403 });
        }
      }
      return setupApp.fetch(req);
    },
  });
  logger.info('aula-mcp.setup_ui.listening', { port: ingressPort });
  process.stdout.write(
    `aula-mcp setup UI listening on http://0.0.0.0:${ingressPort}/ (HA Ingress)\n`,
  );
}

// Graceful shutdown — finish in-flight requests before exiting.
let shuttingDown = false;
async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  process.stdout.write(`\n${signal} received — shutting down gracefully…\n`);
  // Stop the idle sweepers first so they can't fire mid-shutdown and race with
  // session cleanup; this also lets the event loop drain if anything still
  // refs an interval.
  clearInterval(sseSweeper);
  clearInterval(httpSweeper);
  try {
    await Promise.all([
      ...Array.from(sseSessions.keys()).map((sid) => closeSseSession(sid, 'shutdown')),
      ...Array.from(streamableHttpSessions.keys()).map((sid) => closeHttpSession(sid, 'shutdown')),
    ]);
    await server.stop();
    if (setupServer) await setupServer.stop();
  } catch (err) {
    logger.error('aula-mcp.shutdown_error', { error: (err as Error).message });
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

/**
 * Refuse to bind to a non-loopback address unless the operator opts in
 * explicitly. The MCP server is single-user; anyone who can hit `/mcp`
 * effectively *is* the logged-in user. Set AULA_MCP_ALLOW_REMOTE=1 if you
 * understand the implications (e.g. fronted by an authenticated reverse
 * proxy).
 */
function assertSafeBindAddress(host: string): void {
  if (process.env.AULA_MCP_ALLOW_REMOTE === '1') return;
  const loopback = host === '127.0.0.1' || host === '::1' || host === 'localhost';
  if (loopback) return;
  process.stderr.write(
    `Refusing to bind to non-loopback address (${host}). The MCP server is\n` +
      'single-user and exposes your Aula tokens to anyone who can reach /mcp.\n' +
      'If you front it with an authenticated reverse proxy and accept the risk,\n' +
      'set AULA_MCP_ALLOW_REMOTE=1.\n',
  );
  process.exit(2);
}
