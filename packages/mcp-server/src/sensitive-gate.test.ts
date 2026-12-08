import { describe, expect, test } from 'bun:test';
import {
  gateNotifications,
  isSensitiveNotification,
  isSensitiveThread,
  redactSensitiveThread,
  sensitiveAllowed,
} from './sensitive-gate.ts';

describe('sensitiveAllowed', () => {
  test('only the exact opt-in value lifts the gate', () => {
    expect(sensitiveAllowed({})).toBe(false);
    expect(sensitiveAllowed({ AULA_MCP_SENSITIVE: '0' })).toBe(false);
    expect(sensitiveAllowed({ AULA_MCP_SENSITIVE: 'true' })).toBe(false);
    expect(sensitiveAllowed({ AULA_MCP_SENSITIVE: '1' })).toBe(true);
  });
});

describe('isSensitiveThread', () => {
  test("reads Aula's boolean flag only", () => {
    expect(isSensitiveThread({ sensitive: true })).toBe(true);
    expect(isSensitiveThread({ sensitive: false })).toBe(false);
    expect(isSensitiveThread({ sensitive: 'true' })).toBe(false);
    expect(isSensitiveThread(null)).toBe(false);
  });
});

describe('redactSensitiveThread', () => {
  test('keeps an allowlist and drops everything else, including unknown fields', () => {
    const out = redactSensitiveThread({
      id: 7,
      read: true,
      sensitive: true,
      subject: 'emne',
      webUrl: 'https://www.aula.dk/portal/#/beskeder/7',
      lastMessage: { sendDateTime: '2026-12-01T08:00:00', sender: { fullName: 'navn' } },
      latestMessage: { id: 'm.1', sendDateTime: '2026-12-01T08:00:00', text: 'tekst' },
      recipients: [{ fullName: 'navn' }],
      someFutureField: 'x',
    });
    expect(out).toEqual({
      id: 7,
      sensitive: true,
      withheld: true,
      read: true,
      webUrl: 'https://www.aula.dk/portal/#/beskeder/7',
      lastMessage: { sendDateTime: '2026-12-01T08:00:00' },
      latestMessage: { id: 'm.1', sendDateTime: '2026-12-01T08:00:00' },
    });
  });
});

describe('notifications', () => {
  test('matches both sensitive inbox event types', () => {
    expect(
      isSensitiveNotification({ notificationEventType: 'NewSensitiveMessagePrivateInbox' }),
    ).toBe(true);
    expect(
      isSensitiveNotification({ notificationEventType: 'NewSensitiveMessageCommonInbox' }),
    ).toBe(true);
    expect(isSensitiveNotification({ notificationEventType: 'NewMessagePrivateInbox' })).toBe(
      false,
    );
  });

  test('gates arrays nested one level in an object', () => {
    const out = gateNotifications({
      notifications: [{ notificationEventType: 'NewSensitiveMessagePrivateInbox', title: 't' }],
    }) as { notifications: Array<Record<string, unknown>> };
    expect(out.notifications[0]).toEqual({
      sensitive: true,
      withheld: true,
      notificationEventType: 'NewSensitiveMessagePrivateInbox',
    });
  });

  test('passes non-collections through', () => {
    expect(gateNotifications(null)).toBe(null);
    expect(gateNotifications('x')).toBe('x');
  });
});
