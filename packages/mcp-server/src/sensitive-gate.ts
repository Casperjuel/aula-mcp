/**
 * Gate for messages Aula marks as sensitive ("Følsom").
 *
 * Staff mark a thread sensitive when it holds health information, private
 * circumstances or similar, and Aula itself asks for extra MitID before
 * showing it. Those threads are often about other people's children too,
 * people who never chose which AI reads along. So by default the server
 * withholds them: the agent sees that a sensitive thread exists, and when it
 * arrived, but not its subject, participants or content. The parent reads it
 * in Aula.
 *
 * `AULA_MCP_SENSITIVE=1` turns the gate off.
 */

type Row = Record<string, unknown>;

function isRow(v: unknown): v is Row {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** True when the operator opted in to sensitive content with AULA_MCP_SENSITIVE=1. */
export function sensitiveAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.AULA_MCP_SENSITIVE === '1';
}

export const SENSITIVE_WITHHELD_ACTION =
  'This thread is marked sensitive in Aula. Tell the user there is a sensitive ' +
  'message and that they should read it in Aula. Do not guess at its content.';

/** What a tool returns in place of a sensitive thread's content. */
export interface SensitiveWithheld {
  readable: false;
  error: 'sensitive_withheld';
  sensitive: true;
  message: string;
  action: string;
  retryable: false;
}

export function sensitiveWithheld(): SensitiveWithheld {
  return {
    readable: false,
    error: 'sensitive_withheld',
    sensitive: true,
    message: 'Withheld: Aula marks this thread as sensitive.',
    action: SENSITIVE_WITHHELD_ACTION,
    retryable: false,
  };
}

/** Aula's own flag on a thread or a thread's message payload. */
export function isSensitiveThread(thread: unknown): boolean {
  return isRow(thread) && thread.sensitive === true;
}

function pickDate(v: unknown): Row | undefined {
  if (!isRow(v)) return undefined;
  return typeof v.sendDateTime === 'string' ? { sendDateTime: v.sendDateTime } : undefined;
}

/**
 * A sensitive thread reduced to what the agent needs to say "you have a
 * sensitive message": id, read state, when, and the link into Aula. An
 * allowlist, not a denylist: Aula's thread rows carry participants, the
 * children it concerns and more, and new fields must not slip through.
 */
export function redactSensitiveThread(thread: Row): Row {
  const out: Row = { id: thread.id, sensitive: true, withheld: true };
  if (typeof thread.read === 'boolean') out.read = thread.read;
  if (typeof thread.webUrl === 'string') out.webUrl = thread.webUrl;
  const last = pickDate(thread.lastMessage);
  if (last) out.lastMessage = last;
  if (isRow(thread.latestMessage)) {
    const latest: Row = {};
    if (
      typeof thread.latestMessage.id === 'string' ||
      typeof thread.latestMessage.id === 'number'
    ) {
      latest.id = thread.latestMessage.id;
    }
    if (typeof thread.latestMessage.sendDateTime === 'string') {
      latest.sendDateTime = thread.latestMessage.sendDateTime;
    }
    out.latestMessage = latest;
  }
  return out;
}

/**
 * Thread ids seen marked sensitive from any source (list row, thread payload,
 * step-up refusal) during this server's lifetime. Aula's flag is documented on
 * both the list row and the thread payload, but a tool only ever sees one of
 * them per call; remembering ids lets each tool honour what another one saw.
 */
export class SensitiveThreadMemory {
  private readonly ids = new Set<number>();
  private readonly listed = new Set<number>();

  remember(id: unknown): void {
    if (typeof id === 'number' && Number.isFinite(id)) this.ids.add(id);
  }

  has(id: unknown): boolean {
    return typeof id === 'number' && this.ids.has(id);
  }

  /** Record that a thread's list row has been inspected for the flag. */
  markListed(id: unknown): void {
    if (typeof id === 'number' && Number.isFinite(id)) this.listed.add(id);
  }

  /** True once the thread's list row has been inspected. */
  wasListed(id: unknown): boolean {
    return typeof id === 'number' && this.listed.has(id);
  }
}

/**
 * A notification about a sensitive message: Aula's `NewSensitiveMessage*`
 * event types, an explicit `sensitive: true`, or a `threadId` already known to
 * be sensitive.
 */
export function isSensitiveNotification(n: unknown, memory?: SensitiveThreadMemory): boolean {
  if (!isRow(n)) return false;
  if (n.sensitive === true) return true;
  if (typeof n.notificationEventType === 'string' && /Sensitive/i.test(n.notificationEventType)) {
    return true;
  }
  return memory?.has(n.threadId) ?? false;
}

const NOTIFICATION_KEEP = [
  'notificationId',
  'notificationEventType',
  'notificationArea',
  'notificationType',
  'institutionProfileId',
  'institutionCode',
  'triggered',
  'expires',
  'threadId',
] as const;

/** A sensitive-message notification without its title or message text. */
export function redactSensitiveNotification(n: Row): Row {
  const out: Row = { sensitive: true, withheld: true };
  for (const key of NOTIFICATION_KEEP) {
    if (key in n) out[key] = n[key];
  }
  return out;
}

const MAX_DEPTH = 6;

/**
 * Apply the notification gate to whatever `getNotifications` returned. That is
 * normally an array, but the client hands other shapes back untouched, so the
 * whole structure is walked: any object that looks like a sensitive
 * notification is redacted wherever it sits. Remembers sensitive threadIds.
 */
export function gateNotifications(
  value: unknown,
  memory?: SensitiveThreadMemory,
  depth = 0,
): unknown {
  if (Array.isArray(value)) {
    return depth > MAX_DEPTH ? [] : value.map((v) => gateNotifications(v, memory, depth + 1));
  }
  if (!isRow(value)) return value;
  if (isSensitiveNotification(value, memory)) {
    memory?.remember(value.threadId);
    return redactSensitiveNotification(value);
  }
  // Too deep to inspect: drop it rather than pass something unchecked.
  if (depth > MAX_DEPTH) return {};
  const out: Row = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = gateNotifications(v, memory, depth + 1);
  }
  return out;
}
