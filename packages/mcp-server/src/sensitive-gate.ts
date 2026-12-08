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

/** Notification event types Aula uses for sensitive messages, e.g.
 *  `NewSensitiveMessagePrivateInbox`. */
export function isSensitiveNotification(n: unknown): boolean {
  return (
    isRow(n) &&
    typeof n.notificationEventType === 'string' &&
    /Sensitive/i.test(n.notificationEventType)
  );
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

function gateList(list: unknown[]): unknown[] {
  return list.map((n) =>
    isSensitiveNotification(n) && isRow(n) ? redactSensitiveNotification(n) : n,
  );
}

/**
 * Apply the notification gate to whatever `getNotifications` returned. That is
 * normally an array, but the client hands other nestings back untouched, so
 * arrays one level down in an object are gated too.
 */
export function gateNotifications(list: unknown): unknown {
  if (Array.isArray(list)) return gateList(list);
  if (!isRow(list)) return list;
  const out: Row = {};
  for (const [key, value] of Object.entries(list)) {
    out[key] = Array.isArray(value) ? gateList(value) : value;
  }
  return out;
}
