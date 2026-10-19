import { describe, expect, test } from 'bun:test';
import type { AulaTokens } from '@aula-mcp/aula-auth';
import type { AulaClient } from '@aula-mcp/aula-client';
import type { AulaContext } from './aula-context.ts';
import { buildDiscoverManifest } from './discover.ts';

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
      'forloeb',
      'groups',
      'huskelisten',
      'lektier',
      'messages',
      'notifications',
      'opgaver',
      'posts',
      'presence',
      'profiles',
      'skolemad',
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

  test('Meebook forløb widget (0003) → forloeb tool, separate from ugeplan', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0003'] }));
    expect(m.capabilities.forloeb?.tools).toEqual(['aula.forloeb.meebook']);
    expect(m.capabilities.forloeb?.notes).toBeUndefined();
    // 0003 alone is not the weekly plan — ugeplan stays undetected.
    expect(m.capabilities.ugeplan?.summary).toContain('No provider widget detected');
  });

  test('Pay4it skolemad widget (0118) → skolemad tool', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0118'] }));
    expect(m.capabilities.skolemad?.tools).toEqual(['aula.skolemad.pay4it']);
    expect(m.capabilities.skolemad?.notes).toBeUndefined();
  });

  test('forloeb carries a "not detected" note when 0003 absent', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: ['0004'] }));
    expect(m.capabilities.forloeb?.notes).toContain('0003');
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

  test('widgets carries names and type, deduped and sorted by id', async () => {
    const ctx = fakeContext();
    const client = await ctx.getClient();
    (client as unknown as { getProfileContext: () => Promise<unknown> }).getProfileContext =
      async () => ({
        userId: 5000,
        pageConfiguration: {
          widgetConfigurations: [
            { widget: { widgetId: '0118', name: 'Skolemad', type: 'secure' } },
            { widget: { widgetId: '0004', name: 'Ugeplan forældre' } },
            { widget: { widgetId: '0004', name: 'Ugeplan forældre' } },
            { widgetId: '0003' },
          ],
        },
      });
    const m = await buildDiscoverManifest(ctx);
    expect(m.detectedWidgets).toEqual(['0003', '0004', '0118']);
    expect(m.widgets).toEqual([
      { id: '0003' },
      { id: '0004', name: 'Ugeplan forældre' },
      { id: '0118', name: 'Skolemad', type: 'secure' },
    ]);
  });

  test('widgets passes other scalar widget fields through as extra', async () => {
    const ctx = fakeContext();
    const client = await ctx.getClient();
    (client as unknown as { getProfileContext: () => Promise<unknown> }).getProfileContext =
      async () => ({
        userId: 5000,
        pageConfiguration: {
          widgetConfigurations: [
            {
              widget: {
                widgetId: '0118',
                name: 'Skolemad',
                widgetSupplier: 'Pay4it',
                isSecure: true,
                id: 114,
                nested: { ignored: true },
              },
            },
          ],
        },
      });
    const m = await buildDiscoverManifest(ctx);
    expect(m.widgets[0]?.extra).toEqual({ widgetSupplier: 'Pay4it', isSecure: true, id: 114 });
  });

  test('lektier carries a "not detected" note when 0142 absent', async () => {
    const m = await buildDiscoverManifest(fakeContext({ widgets: [] }));
    expect(m.capabilities.lektier?.notes).toContain('0142');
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
