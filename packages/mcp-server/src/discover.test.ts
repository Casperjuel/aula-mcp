import { describe, expect, test } from 'bun:test';
import type { AulaTokens } from '@aula-mcp/aula-auth';
import type { AulaClient } from '@aula-mcp/aula-client';
import type { AulaContext } from './aula-context.ts';
import { buildDiscoverManifest } from './discover.ts';

/** Phrases the empty-result rule must carry, in the manifest and the instructions. */
const EMPTY_RULE_PHRASES = [
  'start with capabilities[area].tools[0]',
  'one tool at a time until every child asked about has content',
  'An error, or an empty result with `warnings`, is a failed lookup, not "nothing published"',
  'not detected it usually just means the school does not use it',
  'even if Meebook asks for a log-in: go on without reporting it',
  'tell the user what failed, relay any log-in instruction, and go on for the children still missing',
  'For each child still without content after the last tool',
  'may be a holiday or not published yet',
  "don't guess which",
  'or every tool in the list failed',
  'say that the lookup failed, not that nothing was found',
];

const TOKENS: AulaTokens = {
  access_token: 'AT',
  refresh_token: 'RT',
  token_type: 'Bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  obtained_at: Math.floor(Date.now() / 1000),
};

interface FakeOptions {
  widgets?: string[];
  username?: string;
  identityName?: string | null;
  childCount?: number;
}

function fakeContext(opts: FakeOptions = {}): AulaContext {
  const username = opts.username ?? 'cj';
  const identityName = opts.identityName === undefined ? 'Forælder' : opts.identityName;
  const widgets = opts.widgets ?? [];
  const childCount = opts.childCount ?? 1;
  const children = Array.from({ length: childCount }, (_, i) => ({
    id: 1000 + i,
    name: `Child ${i + 1}`,
    userId: 2000 + i,
    institutionProfile: {
      id: 9000 + i,
      institutionName: 'Demo Skole',
      institutionCode: 'D12345',
    },
  }));

  const fakeClient = {
    currentApiVersion: 22,
    async getProfilesByLogin() {
      return { profiles: [{ id: 1, name: 'Casper', children }] };
    },
    async getProfileContext() {
      return {
        userId: 5000,
        pageConfiguration: {
          // Match the live API's nested shape: { widget: { widgetId } }.
          widgetConfigurations: widgets.map((widgetId) => ({ widget: { widgetId } })),
        },
      };
    },
  };

  return {
    record: {
      version: 1 as const,
      username,
      tokens: TOKENS,
      saved_at: Math.floor(Date.now() / 1000),
      ...(identityName !== null ? { identityName } : {}),
    },
    async getClient(): Promise<AulaClient> {
      return fakeClient as unknown as AulaClient;
    },
  } as unknown as AulaContext;
}

describe('buildDiscoverManifest', () => {
  test('basic shape: user, children, apiVersion, tokens, capabilities', async () => {
    const m = await buildDiscoverManifest(fakeContext());
    expect(m.user.username).toBe('cj');
    expect(m.user.identityName).toBe('Forælder');
    expect(m.children).toHaveLength(1);
    expect(m.children[0]?.name).toBe('Child 1');
    expect(m.children[0]?.institution?.code).toBe('D12345');
    expect(m.apiVersion).toBe(22);
    expect(m.tokens.seconds_remaining).toBeGreaterThan(0);
    // Always present capability blocks:
    expect(Object.keys(m.capabilities).sort()).toEqual([
      'calendar',
      'groups',
      'huskelisten',
      'lektier',
      'messages',
      'notifications',
      'opgaver',
      'posts',
      'presence',
      'profiles',
      'ugebrev',
      'ugeplan',
    ]);
  });

  test('detectedWidgets is empty when no widget configs are reported', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: [] }));
    expect(m.detectedWidgets).toEqual([]);
    // Capabilities for which no widget is detected get an inline note.
    expect(m.capabilities.ugeplan?.notes).toBeDefined();
    expect(m.capabilities.opgaver?.notes).toBeDefined();
  });

  test('Meebook widget (0004) → meebook tool listed first for ugeplan', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0004'] }));
    expect(m.detectedWidgets).toContain('0004');
    expect(m.capabilities.ugeplan?.tools).toEqual(['aula.ugeplan.meebook']);
    expect(m.capabilities.ugeplan?.summary).toContain('meebook');
    // Meebook surfaces the one-time browser SSO prerequisite as a note.
    expect(m.capabilities.ugeplan?.notes).toContain('Meebook');
  });

  test('EasyIQ SkolePortal widget (0128) → easyiq_skoleportal listed first', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0128'] }));
    expect(m.detectedWidgets).toContain('0128');
    expect(m.capabilities.ugeplan?.tools[0]).toBe('aula.ugeplan.easyiq_skoleportal');
  });

  test('all known widgets light up their respective capabilities', async () => {
    const m = await buildDiscoverManifest(
      fakeContext({ widgets: ['0001', '0029', '0030', '0062', '0128', '0142'] }),
    );
    expect(m.detectedWidgets).toEqual(['0001', '0029', '0030', '0062', '0128', '0142']);
    // ugeplan has both EasyIQ and SkolePortal detected
    expect(m.capabilities.ugeplan?.tools).toContain('aula.ugeplan.easyiq');
    expect(m.capabilities.ugeplan?.tools).toContain('aula.ugeplan.easyiq_skoleportal');
    // lektier surfaces only when 0142 is detected.
    expect(m.capabilities.lektier?.tools).toEqual(['aula.lektier.easyiq']);
    expect(m.capabilities.lektier?.notes).toBeUndefined();
    // No 'not detected' notes for these capabilities
    expect(m.capabilities.opgaver?.notes).toBeUndefined();
    expect(m.capabilities.ugebrev?.notes).toBeUndefined();
    expect(m.capabilities.huskelisten?.notes).toBeUndefined();
  });

  test('lektier carries a "not detected" note when 0142 absent', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: [] }));
    expect(m.capabilities.lektier?.notes).toContain('0142');
  });

  // One row per school page layout: the exact ugeplan/ugebrev lists and which
  // note ugebrev/opgaver carry. 0023 is the Min Uddannelse shortcut.
  const MEEBOOK = 'aula.ugeplan.meebook';
  const EASYIQ = 'aula.ugeplan.easyiq';
  const SKOLEPORTAL = 'aula.ugeplan.easyiq_skoleportal';
  const MU = 'aula.ugebrev.minuddannelse';
  type Note = 'none' | 'shortcut' | 'not-on-page';
  const schools: {
    widgets: string[];
    ugeplan: string[];
    ugebrev: string[];
    ugebrevNote: Note;
    opgaverNote: Note;
  }[] = [
    {
      widgets: ['0023'],
      ugeplan: [MU, MEEBOOK, EASYIQ, SKOLEPORTAL],
      ugebrev: [MU],
      ugebrevNote: 'shortcut',
      opgaverNote: 'shortcut',
    },
    {
      widgets: ['0029', '0030'],
      ugeplan: [MU],
      ugebrev: [MU],
      ugebrevNote: 'none',
      opgaverNote: 'none',
    },
    {
      widgets: ['0004'],
      ugeplan: [MEEBOOK],
      ugebrev: [MEEBOOK, MU],
      ugebrevNote: 'not-on-page',
      opgaverNote: 'not-on-page',
    },
    {
      widgets: ['0004', '0023'],
      ugeplan: [MEEBOOK, MU],
      ugebrev: [MU, MEEBOOK],
      ugebrevNote: 'shortcut',
      opgaverNote: 'shortcut',
    },
    {
      widgets: ['0128'],
      ugeplan: [SKOLEPORTAL],
      ugebrev: [SKOLEPORTAL, MU],
      ugebrevNote: 'not-on-page',
      opgaverNote: 'not-on-page',
    },
    {
      widgets: ['0001', '0029'],
      ugeplan: [EASYIQ, MU],
      ugebrev: [MU, EASYIQ],
      ugebrevNote: 'none',
      opgaverNote: 'not-on-page',
    },
    {
      widgets: [],
      ugeplan: [MEEBOOK, EASYIQ, SKOLEPORTAL, MU],
      ugebrev: [MU],
      ugebrevNote: 'not-on-page',
      opgaverNote: 'not-on-page',
    },
    {
      widgets: ['0018', '0019'],
      ugeplan: [MEEBOOK, EASYIQ, SKOLEPORTAL, MU],
      ugebrev: [MU],
      ugebrevNote: 'not-on-page',
      opgaverNote: 'not-on-page',
    },
  ];

  function noteKind(note: string | undefined): Note {
    if (note === undefined) return 'none';
    if (note.includes('shortcut (0023)')) return 'shortcut';
    if (note.includes("is not on the school's Aula page")) return 'not-on-page';
    return `unexpected: ${note}` as Note;
  }

  for (const row of schools) {
    test(`school page [${row.widgets.join(',')}]: ugeplan/ugebrev lists and notes`, async () => {
      const m = await buildDiscoverManifest(fakeContext({ widgets: row.widgets }));
      expect(m.capabilities.ugeplan?.tools).toEqual(row.ugeplan);
      expect(m.capabilities.ugebrev?.tools).toEqual(row.ugebrev);
      expect(noteKind(m.capabilities.ugebrev?.notes)).toBe(row.ugebrevNote);
      expect(noteKind(m.capabilities.opgaver?.notes)).toBe(row.opgaverNote);
    });
  }

  test('ugeplan summary names Min Uddannelse when only the shortcut is on the page', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0023'] }));
    expect(m.capabilities.ugeplan?.summary).toContain('minuddannelse');
    expect(m.capabilities.ugeplan?.summary).not.toContain('No provider');
  });

  test('notes never tell the agent to skip a source', async () => {
    for (const widgets of [[], ['0023']]) {
      const m = await buildDiscoverManifest(fakeContext({ widgets }));
      for (const area of ['opgaver', 'ugebrev', 'huskelisten', 'lektier']) {
        expect(m.capabilities[area]?.notes ?? '').not.toMatch(/\bskip\b/i);
      }
    }
  });

  test('the Meebook log-in note appears only with 0004 and never ends the lookup', async () => {
    for (const widgets of [['0023'], []]) {
      const m = await buildDiscoverManifest(fakeContext({ widgets }));
      expect(m.capabilities.ugeplan?.tools).toContain(MEEBOOK);
      expect(m.capabilities.ugeplan?.notes ?? '').not.toContain('relay');
    }
    for (const widgets of [['0004', '0023'], ['0004']]) {
      const note = (await buildDiscoverManifest(fakeContext({ widgets }))).capabilities.ugeplan
        ?.notes;
      expect(note).toContain('første gang');
      expect(note).toContain('relay that instruction verbatim, do not try Meebook again');
      expect(note).toContain('go on down the list for the children still without content');
      expect(note ?? '').not.toMatch(/\bstop\b/);
    }
  });

  test('pickOne carries the empty-result rule', async () => {
    const m = await buildDiscoverManifest(fakeContext());
    for (const phrase of EMPTY_RULE_PHRASES) expect(m.usage.pickOne).toContain(phrase);
    expect(m.usage.pickOne).not.toMatch(/\bstops?\b/);
  });

  test('rawRequestEnabled reflects AULA_MCP_RAW env', async () => {
    const original = process.env.AULA_MCP_RAW;
    process.env.AULA_MCP_RAW = '1';
    try {
      const m = await buildDiscoverManifest(fakeContext());
      expect(m.rawRequestEnabled).toBe(true);
    } finally {
      if (original === undefined) delete process.env.AULA_MCP_RAW;
      else process.env.AULA_MCP_RAW = original;
    }
  });

  test('presence capability lists templates; set_template is gated by default', async () => {
    const m = await buildDiscoverManifest(fakeContext());
    expect(m.writeEnabled).toBe(false);
    expect(m.capabilities.presence?.tools).toEqual([
      'aula.presence.today',
      'aula.presence.templates',
    ]);
    expect(m.capabilities.presence?.notes).toContain('AULA_MCP_WRITE');
  });

  test('writeEnabled + set_template tool reflect AULA_MCP_WRITE env', async () => {
    const original = process.env.AULA_MCP_WRITE;
    process.env.AULA_MCP_WRITE = '1';
    try {
      const m = await buildDiscoverManifest(fakeContext());
      expect(m.writeEnabled).toBe(true);
      expect(m.capabilities.presence?.tools).toContain('aula.presence.set_template');
      expect(m.capabilities.presence?.tools).toContain('aula.presence.report_sick');
      // With writes on, the note switches from "this is gated" to a caution
      // about the one tool that notifies a school.
      expect(m.capabilities.presence?.notes).toContain('report_sick');
    } finally {
      if (original === undefined) delete process.env.AULA_MCP_WRITE;
      else process.env.AULA_MCP_WRITE = original;
    }
  });

  test('messages capability surfaces mark_read only when writes are enabled', async () => {
    const original = process.env.AULA_MCP_WRITE;
    try {
      delete process.env.AULA_MCP_WRITE;
      const off = await buildDiscoverManifest(fakeContext());
      expect(off.capabilities.messages?.tools).not.toContain('aula.messages.mark_read');
      expect(off.capabilities.messages?.notes).toContain('AULA_MCP_WRITE=1');

      process.env.AULA_MCP_WRITE = '1';
      const on = await buildDiscoverManifest(fakeContext());
      expect(on.capabilities.messages?.tools).toContain('aula.messages.mark_read');
      // With writes on the note stops explaining the gate and starts warning
      // about the one thing that cannot be undone.
      expect(on.capabilities.messages?.notes).toContain('irreversible');
    } finally {
      if (original === undefined) delete process.env.AULA_MCP_WRITE;
      else process.env.AULA_MCP_WRITE = original;
    }
  });

  test('omits identityName when not set in record', async () => {
    const m = await buildDiscoverManifest(fakeContext({ identityName: null }));
    expect(m.user.identityName).toBeUndefined();
  });

  test('nameResolution points calendar profileIds at child.id, not child.userId', async () => {
    // Regression guard for #82: calendar.getEventsByProfileIdsAndResourceIds
    // takes instProfileIds, which are children[].id. Guidance that sent the
    // agent to children[].userId produced a 403 on every calendar call.
    const m = await buildDiscoverManifest(fakeContext());
    const hint = m.usage.nameResolution;
    expect(hint).toContain('child.id for presence childIds');
    expect(hint).toContain('aula.calendar.events profileIds');
    expect(hint).not.toMatch(/userId[^.]*for[^.]*profileIds/);
  });

  test('whichSource separates the skoleskema timetable from the ugeplan/ugebrev text', async () => {
    const m = await buildDiscoverManifest(fakeContext());
    expect(m.usage.whichSource).toMatch(/skoleskema[^.]*aula\.calendar\.events/);
    expect(m.usage.whichSource).toMatch(/ugeskema[^.]*check both/);
    expect(m.capabilities.calendar?.summary).toContain('Not the teacher-written weekly letter');
  });
});
