import { describe, expect, test } from 'bun:test';
import { isMcpRequestAuthorized, resolveMcpToken } from './mcp-auth.ts';

const req = (url: string, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:7878${url}`, { headers });

describe('resolveMcpToken', () => {
  test('unset or blank disables auth', () => {
    expect(resolveMcpToken({})).toBeUndefined();
    expect(resolveMcpToken({ AULA_MCP_TOKEN: '  ' })).toBeUndefined();
  });
  test('trims the configured value', () => {
    expect(resolveMcpToken({ AULA_MCP_TOKEN: ' s3cret ' })).toBe('s3cret');
  });
});

describe('isMcpRequestAuthorized', () => {
  test('allows everything when no token is configured', () => {
    expect(isMcpRequestAuthorized(req('/mcp'), undefined)).toBe(true);
  });
  test('accepts a matching bearer header', () => {
    expect(isMcpRequestAuthorized(req('/mcp', { authorization: 'Bearer s3cret' }), 's3cret')).toBe(
      true,
    );
    expect(isMcpRequestAuthorized(req('/mcp', { authorization: 'bearer s3cret' }), 's3cret')).toBe(
      true,
    );
  });
  test('accepts a matching query token', () => {
    expect(isMcpRequestAuthorized(req('/sse?token=s3cret'), 's3cret')).toBe(true);
  });
  test('rejects missing, wrong or differently sized tokens', () => {
    expect(isMcpRequestAuthorized(req('/mcp'), 's3cret')).toBe(false);
    expect(isMcpRequestAuthorized(req('/mcp', { authorization: 'Bearer nope' }), 's3cret')).toBe(
      false,
    );
    expect(isMcpRequestAuthorized(req('/sse?token=s3cre'), 's3cret')).toBe(false);
    expect(isMcpRequestAuthorized(req('/mcp', { authorization: 'Basic s3cret' }), 's3cret')).toBe(
      false,
    );
  });
});
