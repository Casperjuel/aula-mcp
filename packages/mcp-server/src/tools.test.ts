import { afterEach, describe, expect, test } from 'bun:test';
import { TokenStoreError } from '@aula-mcp/aula-auth';
import { AulaApiError, AulaStepUpRequiredError, htmlToText } from '@aula-mcp/aula-client';
import {
  describeReadFailure,
  extractPostLinks,
  plainTextToHtml,
  previewMessage,
  registerTools,
  slimPost,
  slimPostAttachment,
  validateSetTemplateArgs,
} from './tools.ts';

// Tests toggle AULA_MCP_SENSITIVE; never let a failed assertion leak it into the next test.
afterEach(() => {
  delete process.env.AULA_MCP_SENSITIVE;
});

describe('validateSetTemplateArgs', () => {
  test('picked_up_by needs pickedUpBy', () => {
    expect(validateSetTemplateArgs({ activityType: 'picked_up_by' })[0]).toContain('pickedUpBy');
    expect(validateSetTemplateArgs({ activityType: 'picked_up_by', pickedUpBy: 'Far' })).toEqual(
      [],
    );
  });

  test('go_home_with needs pickedUpBy', () => {
    expect(validateSetTemplateArgs({ activityType: 'go_home_with' })[0]).toContain('pickedUpBy');
  });

  test('self_decider needs both window times', () => {
    expect(
      validateSetTemplateArgs({ activityType: 'self_decider', selfDeciderStartTime: '14:00' })[0],
    ).toContain('self_decider');
    expect(
      validateSetTemplateArgs({
        activityType: 'self_decider',
        selfDeciderStartTime: '14:00',
        selfDeciderEndTime: '16:00',
      }),
    ).toEqual([]);
  });

  test('send_home with no extra fields is fine', () => {
    expect(validateSetTemplateArgs({ activityType: 'send_home' })).toEqual([]);
  });

  test('a repeating template needs repeatUntil', () => {
    expect(validateSetTemplateArgs({ activityType: 'send_home', repeat: 'weekly' })[0]).toContain(
      'repeatUntil',
    );
    expect(
      validateSetTemplateArgs({
        activityType: 'send_home',
        repeat: 'weekly',
        repeatUntil: '2026-06-30',
      }),
    ).toEqual([]);
  });

  test('a one-off (repeat never / unset) does not need repeatUntil', () => {
    expect(validateSetTemplateArgs({ activityType: 'send_home', repeat: 'never' })).toEqual([]);
    expect(validateSetTemplateArgs({ activityType: 'send_home' })).toEqual([]);
  });
});

/**
 * aula.messages.mark_read is registered only when AULA_MCP_WRITE=1, and its
 * interesting behaviour is resolving `messageId` when the caller omits it.
 * Capture the handler off a stub McpServer rather than driving the whole
 * transport — the registration shape is all we need.
 */
describe('aula.messages.mark_read', () => {
  type ToolHandler = (args: { threadId: number; messageId?: string }) => Promise<{
    content: Array<{ type: 'text'; text: string }>;
  }>;

  /** `pages` models Aula's 20-per-page paging: one array per page. */
  function register(pages: unknown[][]): {
    markRead: (args: { threadId: number; messageId?: string }) => Promise<Record<string, unknown>>;
    calls: Array<[number, string]>;
    pagesRequested: number[];
  } {
    const calls: Array<[number, string]> = [];
    const pagesRequested: number[] = [];
    const fakeClient = {
      async getThreadsPage({ page = 0 }: { page?: number } = {}) {
        pagesRequested.push(page);
        return {
          threads: pages[page] ?? [],
          page,
          hasMorePages: page + 1 < pages.length,
        };
      },
      async setLastReadMessage(threadId: number, messageId: string) {
        calls.push([threadId, messageId]);
        return { ok: true };
      },
    };
    const context = {
      async getClient() {
        return fakeClient;
      },
      async getGuardianUserId() {
        return '5000';
      },
    };
    let handler: ToolHandler | undefined;
    const server = {
      registerTool(name: string, _config: unknown, fn: ToolHandler) {
        if (name === 'aula.messages.mark_read') handler = fn;
      },
    };
    const previous = process.env.AULA_MCP_WRITE;
    process.env.AULA_MCP_WRITE = '1';
    try {
      // biome-ignore lint/suspicious/noExplicitAny: structural stubs for McpServer/AulaContext
      registerTools(server as any, context as any);
    } finally {
      if (previous === undefined) delete process.env.AULA_MCP_WRITE;
      else process.env.AULA_MCP_WRITE = previous;
    }
    if (!handler) throw new Error('aula.messages.mark_read was not registered');
    const registered = handler;
    return {
      async markRead(args) {
        const res = await registered(args);
        const [first] = res.content;
        if (!first) throw new Error('tool returned no content');
        return JSON.parse(first.text) as Record<string, unknown>;
      },
      calls,
      pagesRequested,
    };
  }

  test('passes an explicit messageId straight through', async () => {
    const { markRead, calls, pagesRequested } = register([]);
    const out = await markRead({ threadId: 42, messageId: '6a3d24.99' });
    expect(calls).toEqual([[42, '6a3d24.99']]);
    expect(out.ok).toBe(true);
    // An explicit id means no reason to go looking for the thread.
    expect(pagesRequested).toEqual([]);
  });

  test('resolves messageId from the thread list when omitted', async () => {
    const { markRead, calls } = register([
      [
        { id: 7, latestMessage: { id: 'aaa.1' } },
        { id: 42, latestMessage: { id: 'bbb.2' } },
      ],
    ]);
    const out = await markRead({ threadId: 42 });
    expect(calls).toEqual([[42, 'bbb.2']]);
    expect(out.messageId).toBe('bbb.2');
  });

  test('pages past the first 20 to find an older thread', async () => {
    const { markRead, calls, pagesRequested } = register([
      [{ id: 7, latestMessage: { id: 'aaa.1' } }],
      [{ id: 8, latestMessage: { id: 'bbb.2' } }],
      [{ id: 42, latestMessage: { id: 'ccc.3' } }],
    ]);
    const out = await markRead({ threadId: 42 });
    expect(pagesRequested).toEqual([0, 1, 2]);
    expect(calls).toEqual([[42, 'ccc.3']]);
    expect(out.messageId).toBe('ccc.3');
  });

  test('stops paging when Aula says there are no more pages', async () => {
    const { markRead, calls, pagesRequested } = register([
      [{ id: 7, latestMessage: { id: 'aaa.1' } }],
      [{ id: 8, latestMessage: { id: 'bbb.2' } }],
    ]);
    const out = await markRead({ threadId: 42 });
    expect(pagesRequested).toEqual([0, 1]);
    expect(calls).toEqual([]);
    expect(out.error).toBe('message_id_unresolved');
  });

  test('reports message_id_unresolved rather than writing a bogus marker', async () => {
    const { markRead, calls } = register([[{ id: 7, latestMessage: { id: 'aaa.1' } }]]);
    const out = await markRead({ threadId: 42 });
    expect(calls).toEqual([]);
    expect(out.error).toBe('message_id_unresolved');
  });

  test('is not registered without AULA_MCP_WRITE=1', () => {
    let seen = false;
    const server = {
      registerTool(name: string) {
        if (name === 'aula.messages.mark_read') seen = true;
      },
    };
    const previous = process.env.AULA_MCP_WRITE;
    delete process.env.AULA_MCP_WRITE;
    try {
      // biome-ignore lint/suspicious/noExplicitAny: structural stub for McpServer
      registerTools(server as any, {} as any);
    } finally {
      if (previous !== undefined) process.env.AULA_MCP_WRITE = previous;
    }
    expect(seen).toBe(false);
  });
});

describe('describeReadFailure', () => {
  test('classifies step-up, expired session, network and unknown', () => {
    expect(describeReadFailure(new AulaStepUpRequiredError('x')).error).toBe('step_up_required');
    expect(describeReadFailure(new AulaApiError('x', 401, 'https://a/b', '')).error).toBe(
      'session_expired',
    );
    const server = describeReadFailure(new AulaApiError('x', 500, 'https://a/b', ''));
    expect(server).toMatchObject({ error: 'unreadable', retryable: true });
    expect(describeReadFailure(new TypeError('fetch failed')).error).toBe('network');
    expect(describeReadFailure(new Error('boom')).error).toBe('unreadable');
  });

  test('410 is a retired API version, not an expired session', () => {
    const out = describeReadFailure(new AulaApiError('x', 410, 'https://a/b', ''));
    expect(out).toMatchObject({ error: 'unreadable', retryable: false });
  });

  test('missing tokens on disk is session_expired; other token store errors are not', () => {
    const missing = new TokenStoreError('No tokens on disk. Run `aula login` first.');
    expect(describeReadFailure(missing).error).toBe('session_expired');
    expect(describeReadFailure(new TokenStoreError('Token file is not valid JSON')).error).toBe(
      'unreadable',
    );
    expect(describeReadFailure(new Error('No tokens here')).error).toBe('unreadable');
  });

  test('never echoes raw error text for non-step-up failures', () => {
    const out = describeReadFailure(new Error('access_token=SECRET'));
    expect(JSON.stringify(out)).not.toContain('SECRET');
  });
});

describe('previewMessage', () => {
  test('short messages come back whole', () => {
    const p = previewMessage({
      text: { html: '<p>Husk badetøj</p>' },
      sender: { fullName: 'Lærer' },
      sendDateTime: '2026-10-29T08:00:00+01:00',
    });
    expect(p.text).toBe('Husk badetøj');
    expect(p.needsSummary).toBe(false);
    expect(p.excerpt).toBeUndefined();
    expect(p.sender).toBe('Lærer');
  });

  test('long messages get an excerpt and a summarise flag, not the full text', () => {
    const long = `${'ord '.repeat(400)}slut`;
    const p = previewMessage({ text: { plain: long }, attachments: [{}] });
    expect(p.needsSummary).toBe(true);
    expect(p.text).toBeUndefined();
    expect(p.excerpt?.length).toBeLessThan(320);
    expect(p.excerpt?.endsWith('…')).toBe(true);
    expect(p.length).toBe(long.length);
    expect(p.hasAttachments).toBe(true);
  });
});

describe('aula.messages.list_threads content', () => {
  type H = (a: { includeContent?: 'unread' | 'all' | 'none' }) => Promise<{
    content: Array<{ type: 'text'; text: string }>;
  }>;

  function run(
    getMessages: (id: number) => Promise<{ messages: unknown[]; sensitive?: boolean }>,
    threads: Array<Record<string, unknown>> = [
      { id: 1, read: false },
      { id: 2, read: true },
    ],
  ): (a: { includeContent?: 'unread' | 'all' | 'none' }) => Promise<Record<string, unknown>> {
    const client = {
      async getThreadsPage() {
        return {
          threads,
          page: 0,
          hasMorePages: false,
        };
      },
      getMessagesForThread: getMessages,
    };
    const context = {
      async getClient() {
        return client;
      },
      async getGuardianUserId() {
        return '5000';
      },
    };
    let handler: H | undefined;
    const server = {
      registerTool(name: string, _c: unknown, fn: H) {
        if (name === 'aula.messages.list_threads') handler = fn;
      },
    };
    // biome-ignore lint/suspicious/noExplicitAny: structural stubs for McpServer/AulaContext
    registerTools(server as any, context as any);
    if (!handler) throw new Error('list_threads was not registered');
    const h = handler;
    return async (a) => {
      const first = (await h(a)).content[0];
      if (!first) throw new Error('no content');
      return JSON.parse(first.text) as Record<string, unknown>;
    };
  }

  test('adds the newest message to each thread and marks unreadable ones', async () => {
    process.env.AULA_MCP_SENSITIVE = '1';
    const list = run(async (id) => {
      if (id === 2) throw new AulaStepUpRequiredError('step up');
      return {
        messages: [
          { text: { plain: 'gammel' }, sendDateTime: '2026-10-01' },
          { text: { plain: 'nyeste' }, sendDateTime: '2026-10-02' },
        ],
      };
    });
    const out = (await list({ includeContent: 'all' })) as {
      threads: Array<{ latest: Record<string, unknown> }>;
    };
    expect(out.threads[0]?.latest.text).toBe('nyeste');
    expect(out.threads[0]?.latest.readable).toBe(true);
    const blocked = out.threads[1] as unknown as { sensitive?: boolean; id: number };
    expect(blocked.id).toBe(2);
    expect(blocked.sensitive).toBe(true);
    expect(out.threads[1]?.latest).toMatchObject({
      readable: false,
      error: 'step_up_required',
      retryable: true,
    });
    expect(String(out.threads[1]?.latest.action)).toContain('aula login');
    delete process.env.AULA_MCP_SENSITIVE;
  });

  describe('sensitive threads', () => {
    const sensitiveRow = {
      id: 3,
      read: false,
      sensitive: true,
      subject: 'Bekymring om trivsel',
      lastMessage: { sendDateTime: '2026-12-01T08:00:00', sender: { fullName: 'Lærer' } },
      latestMessage: { id: 'm.1', sendDateTime: '2026-12-01T08:00:00' },
      regardingChildren: [{ displayName: 'Barn' }],
      webUrl: 'https://www.aula.dk/portal/#/beskeder/3',
    };

    test('withheld by default: no subject, sender, participants or content', async () => {
      delete process.env.AULA_MCP_SENSITIVE;
      const fetched: number[] = [];
      const list = run(
        async (id) => {
          fetched.push(id);
          return { messages: [{ text: { plain: 'hemmeligt' }, sendDateTime: '2026-12-01' }] };
        },
        [{ id: 1, read: false }, sensitiveRow],
      );
      const out = (await list({ includeContent: 'all' })) as {
        threads: Array<Record<string, unknown>>;
      };
      expect(fetched).toEqual([1]);
      const row = out.threads[1] ?? {};
      expect(row).toMatchObject({ id: 3, sensitive: true, withheld: true, read: false });
      expect(row.latest).toMatchObject({ readable: false, error: 'sensitive_withheld' });
      const text = JSON.stringify(row);
      for (const leak of ['Bekymring', 'Lærer', 'Barn', 'hemmeligt']) {
        expect(text).not.toContain(leak);
      }
    });

    test("withheld with includeContent: 'none' too", async () => {
      delete process.env.AULA_MCP_SENSITIVE;
      const list = run(async () => ({ messages: [] }), [sensitiveRow]);
      const out = (await list({ includeContent: 'none' })) as {
        threads: Array<Record<string, unknown>>;
      };
      expect(JSON.stringify(out.threads)).not.toContain('Bekymring');
      expect(out.threads[0]).toMatchObject({ id: 3, withheld: true });
    });

    test('withheld when only the thread payload carries the flag', async () => {
      delete process.env.AULA_MCP_SENSITIVE;
      const list = run(
        async () => ({ sensitive: true, messages: [{ text: { plain: 'hemmeligt' } }] }),
        [{ id: 4, read: false, subject: 'Skjult emne' }],
      );
      const out = (await list({})) as { threads: Array<Record<string, unknown>> };
      expect(JSON.stringify(out.threads)).not.toContain('hemmeligt');
      expect(JSON.stringify(out.threads)).not.toContain('Skjult emne');
      expect(out.threads[0]).toMatchObject({ id: 4, withheld: true });
    });

    test('a step-up refusal is withheld like any sensitive thread', async () => {
      delete process.env.AULA_MCP_SENSITIVE;
      const list = run(async () => {
        throw new AulaStepUpRequiredError('step up');
      }, [{ id: 5, read: false, subject: 'Skjult emne' }]);
      const out = (await list({})) as { threads: Array<Record<string, unknown>> };
      expect(out.threads[0]?.latest).toMatchObject({ error: 'sensitive_withheld' });
      expect(JSON.stringify(out.threads)).not.toContain('Skjult emne');
    });

    test('AULA_MCP_SENSITIVE=1 shows them in full', async () => {
      process.env.AULA_MCP_SENSITIVE = '1';
      const list = run(
        async () => ({ sensitive: true, messages: [{ text: { plain: 'hemmeligt' } }] }),
        [sensitiveRow],
      );
      const out = (await list({})) as { threads: Array<Record<string, unknown>> };
      expect(out.threads[0]?.subject).toBe('Bekymring om trivsel');
      expect(out.threads[0]?.latest).toMatchObject({ readable: true, text: 'hemmeligt' });
      delete process.env.AULA_MCP_SENSITIVE;
    });
  });

  test('by default only unread threads are fetched', async () => {
    const fetched: number[] = [];
    const list = run(async (id) => {
      fetched.push(id);
      return { messages: [{ text: { plain: 'ny' }, sendDateTime: '2026-10-02' }] };
    });
    const out = (await list({})) as { threads: Array<Record<string, unknown>> };
    expect(fetched).toEqual([1]);
    expect(out.threads[0]?.latest).toBeDefined();
    expect(out.threads[1]?.latest).toBeUndefined();
  });

  test("includeContent: 'none' skips the per-thread fetch", async () => {
    let fetched = 0;
    const list = run(async () => {
      fetched++;
      return { messages: [] };
    });
    const out = (await list({ includeContent: 'none' })) as {
      threads: Array<Record<string, unknown>>;
    };
    expect(fetched).toBe(0);
    expect(out.threads[0]?.latest).toBeUndefined();
  });
});

describe('plainTextToHtml', () => {
  test('escapes markup and builds paragraphs and line breaks', () => {
    expect(plainTextToHtml('Hej <b>&\nTak\n\nVenlig hilsen')).toBe(
      '<p>Hej &lt;b&gt;&amp;<br>Tak</p><p>Venlig hilsen</p>',
    );
  });
});

describe('aula.messages.reply', () => {
  type Args = { threadId: number; text: string; send?: boolean };
  type Handler = (a: Args) => Promise<{ content: Array<{ type: 'text'; text: string }> }>;

  function register(): { reply: (a: Args) => Promise<Record<string, unknown>>; sent: unknown[][] } {
    const sent: unknown[][] = [];
    const context = {
      async getClient() {
        return {
          async replyToThread(id: number, html: string) {
            sent.push([id, html]);
            return { ok: true };
          },
        };
      },
      async getGuardianUserId() {
        return '5000';
      },
    };
    let handler: Handler | undefined;
    const server = {
      registerTool(name: string, _c: unknown, fn: Handler) {
        if (name === 'aula.messages.reply') handler = fn;
      },
    };
    const previous = process.env.AULA_MCP_WRITE;
    process.env.AULA_MCP_WRITE = '1';
    try {
      // biome-ignore lint/suspicious/noExplicitAny: structural stubs for McpServer/AulaContext
      registerTools(server as any, context as any);
    } finally {
      if (previous === undefined) delete process.env.AULA_MCP_WRITE;
      else process.env.AULA_MCP_WRITE = previous;
    }
    if (!handler) throw new Error('aula.messages.reply was not registered');
    const h = handler;
    return {
      async reply(a) {
        const first = (await h(a)).content[0];
        if (!first) throw new Error('tool returned no content');
        return JSON.parse(first.text) as Record<string, unknown>;
      },
      sent,
    };
  }

  test('without send it only previews and posts nothing', async () => {
    const { reply, sent } = register();
    const out = await reply({ threadId: 42, text: 'Tak' });
    expect(out.sent).toBe(false);
    expect(sent).toEqual([]);
  });

  test('send: true posts the HTML-encoded text', async () => {
    const { reply, sent } = register();
    const out = await reply({ threadId: 42, text: 'Tak <3', send: true });
    expect(out.sent).toBe(true);
    expect(sent).toEqual([[42, '<p>Tak &lt;3</p>']]);
  });
});

describe('htmlToText', () => {
  test('block-level tags become line breaks, inline markup is dropped', () => {
    expect(htmlToText('<p>Husk badetøj</p><p>og håndklæde</p>')).toBe('Husk badetøj\nog håndklæde');
    expect(htmlToText('Line one<br/>Line two')).toBe('Line one\nLine two');
    expect(htmlToText('<div><strong>Fed</strong> tekst</div>')).toBe('Fed tekst');
  });

  test('decodes the entities Aula actually emits', () => {
    expect(htmlToText('Mor &amp; far')).toBe('Mor & far');
    expect(htmlToText('a&nbsp;b')).toBe('a b');
    expect(htmlToText('&lt;ikke en tag&gt;')).toBe('<ikke en tag>');
  });

  test('collapses runs of blank lines and trims', () => {
    expect(htmlToText('<p>a</p><p></p><p></p><p>b</p>')).toBe('a\n\nb');
  });

  test('empty content is empty, not "undefined"', () => {
    expect(htmlToText('')).toBe('');
  });
});

describe('slimPost', () => {
  test('keeps the fields a reader and get_attachment need', () => {
    const slim = slimPost({
      id: 42,
      title: 'Sommerfest',
      publishAt: '2026-06-01T10:00:00+02:00',
      isImportant: true,
      content: { html: '<p>Kom glad</p>' },
      ownerProfile: {
        fullName: 'Lærer Hansen',
        institution: { institutionName: 'Klub Solsikken' },
      },
      attachments: [
        { file: { name: 'plan.pdf', url: 'https://cdn/plan.pdf', mediaType: 'application/pdf' } },
      ],
    });

    expect(slim.id).toBe(42);
    expect(slim.title).toBe('Sommerfest');
    expect(slim.date).toBe('2026-06-01T10:00:00+02:00');
    expect(slim.author).toBe('Lærer Hansen');
    // institutionName is what tells school and club apart at a glance.
    expect(slim.institution).toBe('Klub Solsikken');
    expect(slim.isImportant).toBe(true);
    expect(slim.content).toBe('Kom glad');
    expect(slim.attachments?.[0]?.url).toBe('https://cdn/plan.pdf');
  });

  test('keeps webUrl when the client set one, and omits it otherwise', () => {
    expect(slimPost({ id: 1, webUrl: 'https://www.aula.dk/portal/#/overblik/1' }).webUrl).toBe(
      'https://www.aula.dk/portal/#/overblik/1',
    );
    expect('webUrl' in slimPost({ id: 1 })).toBe(false);
  });

  test('falls back to timestamp when publishAt is absent', () => {
    expect(slimPost({ timestamp: '2026-05-05T08:00:00Z' }).date).toBe('2026-05-05T08:00:00Z');
  });

  test('omits isImportant and attachments rather than emitting empty values', () => {
    const slim = slimPost({ id: 1, content: { html: '<p>hej</p>' } });
    expect('isImportant' in slim).toBe(false);
    expect('attachments' in slim).toBe(false);
  });

  test('lists attachments with no usable URL instead of dropping them', () => {
    const slim = slimPost({
      id: 1,
      attachments: [{ name: 'ingen-url.pdf' }, { file: { name: 'ok.pdf', url: 'https://cdn/ok' } }],
    });
    expect(slim.attachments).toHaveLength(2);
    expect(slim.attachments?.[0]).toMatchObject({
      kind: 'unknown',
      name: 'ingen-url.pdf',
      downloadable: false,
      fields: ['name'],
    });
    expect(slim.attachments?.[1]).toMatchObject({
      kind: 'file',
      name: 'ok.pdf',
      downloadable: true,
    });
  });
});

describe('extractPostLinks', () => {
  test('keeps link URLs and text that htmlToText drops', () => {
    const html =
      '<p>Læs nærmere i det vedhæftet <a href="https://x.dk/a?b=1&amp;c=2" target="_blank">dokument</a>.</p>' +
      '<p><img alt="" src="https://cdn/pic.jpg"></p>';
    expect(extractPostLinks(html)).toEqual([
      { kind: 'link', url: 'https://x.dk/a?b=1&c=2', text: 'dokument' },
      { kind: 'image', url: 'https://cdn/pic.jpg' },
    ]);
  });

  test('skips data: images, non-http links and duplicates', () => {
    const html =
      '<a href="mailto:a@b.dk">mail</a><img src="data:image/png;base64,AAAA">' +
      "<a href='https://x.dk'>1</a><a href='https://x.dk'>2</a>";
    expect(extractPostLinks(html)).toEqual([{ kind: 'link', url: 'https://x.dk', text: '1' }]);
  });

  test('stays fast on malformed HTML (no catastrophic backtracking)', () => {
    const t = performance.now();
    extractPostLinks('<a href="x" '.repeat(20_000));
    extractPostLinks('<img src="'.repeat(20_000));
    expect(performance.now() - t).toBeLessThan(500);
  });

  test('reads unquoted and upper-case attributes', () => {
    expect(extractPostLinks('<A HREF=https://u.dk/x>Ud&amp;flugt</A>')).toEqual([
      { kind: 'link', url: 'https://u.dk/x', text: 'Ud&flugt' },
    ]);
  });

  test('slimPost adds links only when there are some', () => {
    expect('links' in slimPost({ id: 1, content: { html: '<p>hej</p>' } })).toBe(false);
    expect(
      slimPost({ id: 1, content: { html: '<a href="https://x.dk">x</a>' } }).links,
    ).toHaveLength(1);
  });
});

describe('slimPostAttachment', () => {
  test('reads images from media.file, as thread messages do', () => {
    expect(
      slimPostAttachment({
        file: null,
        media: {
          title: 'Billede',
          mediaType: 'image',
          file: { name: 'IMG_1.jpg', url: 'https://cdn/img' },
        },
        link: null,
        document: null,
      }),
    ).toEqual({
      kind: 'media',
      name: 'IMG_1.jpg',
      url: 'https://cdn/img',
      mediaType: 'image',
      downloadable: true,
    });
  });

  test('prefers file over media when both are set', () => {
    const out = slimPostAttachment({
      file: { name: 'a.pdf', url: 'https://cdn/a', mediaType: 'application/pdf' },
      media: { file: { name: 'b.jpg', url: 'https://cdn/b' } },
    });
    expect(out.kind).toBe('file');
    expect(out.url).toBe('https://cdn/a');
  });

  test('keeps a top-level url', () => {
    expect(slimPostAttachment({ name: 'x.pdf', url: 'https://cdn/x' })).toMatchObject({
      kind: 'file',
      url: 'https://cdn/x',
      downloadable: true,
    });
  });

  test('lists a web link as a link, not a download', () => {
    expect(
      slimPostAttachment({ file: null, link: { url: 'https://example.dk', name: 'Info' } }),
    ).toMatchObject({ kind: 'link', name: 'Info', url: 'https://example.dk', downloadable: false });
  });

  test('lists a Dokumenter file with its id and a note', () => {
    const out = slimPostAttachment({
      file: null,
      media: null,
      link: null,
      document: { id: 77, title: 'Forældrebrev', documentType: 'Internal' },
    });
    expect(out).toMatchObject({
      kind: 'document',
      name: 'Forældrebrev',
      documentId: 77,
      downloadable: false,
    });
    expect(out.note).toContain('Aula');
  });

  test('names the filled envelopes of an unknown shape, and nothing else', () => {
    const out = slimPostAttachment({
      id: 5,
      file: null,
      somethingNew: { url: 'secret' },
    } as never);
    expect(out.kind).toBe('unknown');
    expect(out.fields).toEqual(['id', 'somethingNew']);
    expect(JSON.stringify(out)).not.toContain('secret');
  });
});

describe('sensitive gate on get_thread, get_attachment and notifications', () => {
  type Handler = (a: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

  function tools(
    client: Record<string, unknown>,
    rows: Array<Record<string, unknown>> = [{ id: 3 }],
  ): (name: string) => Handler {
    const withList = {
      async getThreadsPage() {
        return { threads: rows, page: 0, hasMorePages: false };
      },
      ...client,
    };
    const handlers = new Map<string, Handler>();
    const server = {
      registerTool(name: string, _c: unknown, fn: Handler) {
        handlers.set(name, fn);
      },
    };
    const context = {
      async getClient() {
        return withList;
      },
      async getGuardianUserId() {
        return '5000';
      },
    };
    // biome-ignore lint/suspicious/noExplicitAny: structural stubs for McpServer/AulaContext
    registerTools(server as any, context as any);
    return (name) => {
      const h = handlers.get(name);
      if (!h) throw new Error(`${name} was not registered`);
      return h;
    };
  }

  async function call(h: Handler, args: Record<string, unknown>): Promise<unknown> {
    return JSON.parse((await h(args)).content[0]?.text ?? 'null');
  }

  const sensitiveThread = {
    subject: 'Bekymring om trivsel',
    sensitive: true,
    messages: [
      {
        text: { plain: 'hemmeligt' },
        attachments: [{ file: { name: 'notat.pdf', url: 'https://example.invalid/x' } }],
      },
    ],
  };

  test('get_thread withholds a sensitive thread by default', async () => {
    delete process.env.AULA_MCP_SENSITIVE;
    const get = tools({ getMessagesForThread: async () => sensitiveThread })(
      'aula.messages.get_thread',
    );
    const out = await call(get, { threadId: 3 });
    expect(out).toMatchObject({ threadId: 3, readable: false, error: 'sensitive_withheld' });
    expect(JSON.stringify(out)).not.toContain('hemmeligt');
    expect(JSON.stringify(out)).not.toContain('Bekymring');
  });

  test('get_thread maps a step-up refusal to sensitive_withheld by default', async () => {
    delete process.env.AULA_MCP_SENSITIVE;
    const get = tools({
      getMessagesForThread: async () => {
        throw new AulaStepUpRequiredError('step up');
      },
    })('aula.messages.get_thread');
    expect(await call(get, { threadId: 3 })).toMatchObject({ error: 'sensitive_withheld' });
  });

  test('get_thread returns it in full with AULA_MCP_SENSITIVE=1', async () => {
    process.env.AULA_MCP_SENSITIVE = '1';
    const get = tools({ getMessagesForThread: async () => sensitiveThread })(
      'aula.messages.get_thread',
    );
    expect(await call(get, { threadId: 3 })).toMatchObject({ subject: 'Bekymring om trivsel' });
    delete process.env.AULA_MCP_SENSITIVE;
  });

  test('get_attachment refuses a sensitive thread by default without downloading', async () => {
    delete process.env.AULA_MCP_SENSITIVE;
    const get = tools({ getMessagesForThread: async () => sensitiveThread })(
      'aula.messages.get_attachment',
    );
    const out = await call(get, { threadId: 3, attachmentIndex: 0 });
    expect(out).toMatchObject({ error: 'sensitive_withheld' });
    expect(JSON.stringify(out)).not.toContain('notat.pdf');
  });

  test('notifications about sensitive messages lose their title and text', async () => {
    delete process.env.AULA_MCP_SENSITIVE;
    const list = tools({
      getNotifications: async () => [
        {
          notificationId: 'a',
          notificationEventType: 'NewSensitiveMessagePrivateInbox',
          notificationArea: 'Messages',
          threadId: 3,
          title: 'Bekymring om trivsel',
          messageText: 'hemmeligt',
        },
        { notificationId: 'b', notificationEventType: 'PostSharedWithMe', postTitle: 'Juletræ' },
      ],
    })('aula.notifications.list');
    const out = (await call(list, {})) as Array<Record<string, unknown>>;
    expect(out[0]).toMatchObject({ notificationId: 'a', threadId: 3, withheld: true });
    expect(JSON.stringify(out[0])).not.toContain('hemmeligt');
    expect(JSON.stringify(out[0])).not.toContain('Bekymring');
    expect(out[1]?.postTitle).toBe('Juletræ');
  });

  const plainThread = {
    subject: 'Bekymring om trivsel',
    messages: [
      {
        text: { plain: 'hemmeligt' },
        attachments: [{ file: { name: 'notat.pdf', url: 'https://example.invalid/x' } }],
      },
    ],
  };

  test('get_thread honours a flag that only the list row carries', async () => {
    const get = tools({ getMessagesForThread: async () => plainThread }, [
      { id: 3, sensitive: true },
    ])('aula.messages.get_thread');
    const out = await call(get, { threadId: 3 });
    expect(out).toMatchObject({ error: 'sensitive_withheld' });
    expect(JSON.stringify(out)).not.toContain('hemmeligt');
  });

  test('get_attachment honours a flag that only the list row carries', async () => {
    const get = tools({ getMessagesForThread: async () => plainThread }, [
      { id: 3, sensitive: true },
    ])('aula.messages.get_attachment');
    const out = await call(get, { threadId: 3, attachmentIndex: 0 });
    expect(out).toMatchObject({ error: 'sensitive_withheld' });
  });

  test('get_attachment maps a step-up refusal to sensitive_withheld', async () => {
    const get = tools({
      getMessagesForThread: async () => {
        throw new AulaStepUpRequiredError('step up');
      },
    })('aula.messages.get_attachment');
    expect(await call(get, { threadId: 3, attachmentIndex: 0 })).toMatchObject({
      readable: false,
      error: 'sensitive_withheld',
    });
  });

  test('list_threads remembers a thread get_thread found sensitive', async () => {
    const tool = tools({ getMessagesForThread: async () => sensitiveThread }, [
      { id: 3, read: true, subject: 'Bekymring om trivsel' },
    ]);
    await call(tool('aula.messages.get_thread'), { threadId: 3 });
    for (const includeContent of ['none', 'unread'] as const) {
      const out = await call(tool('aula.messages.list_threads'), { includeContent });
      expect(JSON.stringify(out)).not.toContain('Bekymring');
    }
  });

  test('notifications: explicit flag, known thread, deep nesting and a bare object', async () => {
    const tool = tools({
      getMessagesForThread: async () => sensitiveThread,
      getNotifications: async () => ({
        data: {
          items: [
            {
              notificationEventType: 'NewMessagePrivateInbox',
              sensitive: true,
              title: 'A-hemmelig',
            },
            {
              notificationEventType: 'NewMessagePrivateInbox',
              threadId: 3,
              messageText: 'B-hemmelig',
            },
            { notificationEventType: 'NewMessagePrivateInbox', threadId: 9, messageText: 'synlig' },
          ],
        },
      }),
    });
    await call(tool('aula.messages.get_thread'), { threadId: 3 });
    const text = JSON.stringify(await call(tool('aula.notifications.list'), {}));
    expect(text).not.toContain('A-hemmelig');
    expect(text).not.toContain('B-hemmelig');
    expect(text).toContain('synlig');

    const bare = tools({
      getNotifications: async () => ({
        notificationEventType: 'NewSensitiveMessagePrivateInbox',
        title: 'C-hemmelig',
      }),
    })('aula.notifications.list');
    expect(JSON.stringify(await call(bare, {}))).not.toContain('C-hemmelig');
  });
});
