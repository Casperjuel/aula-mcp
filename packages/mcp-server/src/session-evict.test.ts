import { describe, expect, test } from 'bun:test';
import { pickEvictableSession } from './session-evict.ts';

const s = (lastActivityAt: number, inFlight = 0) => ({ lastActivityAt, inFlight });

describe('pickEvictableSession', () => {
  test('picks the least recently active idle session', () => {
    const m = new Map([
      ['a', s(300)],
      ['b', s(100)],
      ['c', s(200)],
    ]);
    expect(pickEvictableSession(m)).toBe('b');
  });

  test('never picks a session with a request in flight', () => {
    const m = new Map([
      ['a', s(100, 1)],
      ['b', s(200)],
    ]);
    expect(pickEvictableSession(m)).toBe('b');
  });

  test('returns undefined when every session is busy or the map is empty', () => {
    expect(pickEvictableSession(new Map([['a', s(1, 2)]]))).toBeUndefined();
    expect(pickEvictableSession(new Map())).toBeUndefined();
  });
});
