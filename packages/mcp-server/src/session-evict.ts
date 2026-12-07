/**
 * Pick the session to evict when the /mcp session map is full: the least
 * recently active one with no request in flight. Returns undefined when every
 * session is busy, in which case the caller still answers 503.
 *
 * Evicting an idle session is harmless for MCP clients: the next request on it
 * gets 404 "Session not found" and the client re-initialises. Refusing the new
 * session instead (503) breaks the client that is trying to connect right now.
 */
export function pickEvictableSession<T extends { lastActivityAt: number; inFlight: number }>(
  sessions: ReadonlyMap<string, T>,
): string | undefined {
  let victim: string | undefined;
  let oldest = Number.POSITIVE_INFINITY;
  for (const [id, s] of sessions) {
    if (s.inFlight > 0) continue;
    if (s.lastActivityAt < oldest) {
      oldest = s.lastActivityAt;
      victim = id;
    }
  }
  return victim;
}
