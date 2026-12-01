import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
import { parseContextLength, RAGClient, scopeTokenBinding, type HistoryTurn } from '../src/rag_client.js';

type Seen = { url?: string; method?: string; headers: http.IncomingHttpHeaders; body: any };

let server: http.Server;
let baseUrl: string;
let seen: Seen[] = [];
let respondHeaders: Record<string, string> = {};
let respond: (res: http.ServerResponse) => void = (res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ results: [] }));
};

before(async () => {
    server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
            let body: any = null;
            try {
                body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            } catch {
                body = null;
            }
            seen.push({ url: req.url, method: req.method, headers: req.headers, body });
            respond(res);
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/internal/voice-rag`;
});

after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
});

function reply(status: number, payload: unknown, extraHeaders: Record<string, string> = {}) {
    seen = [];
    respondHeaders = extraHeaders;
    respond = (res) => {
        res.writeHead(status, { 'Content-Type': 'application/json', ...respondHeaders });
        res.end(JSON.stringify(payload));
    };
}

test('sends x-api-key and x-rag-scope-token when a token is given', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('hello', 'token-placeholder');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].headers['x-api-key'], 'key-placeholder');
    assert.equal(seen[0].headers['x-rag-scope-token'], 'token-placeholder');
});

test('sends no x-rag-scope-token header without a token', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('hello');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].headers['x-api-key'], 'key-placeholder');
    assert.equal('x-rag-scope-token' in seen[0].headers, false);
});

test('keeps query, userId and matchCount in the body for old-app compatibility', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('what is x', 'token-placeholder', 'user-id-placeholder');
    assert.deepEqual(seen[0].body, { query: 'what is x', userId: 'user-id-placeholder', matchCount: 5 });
});

test('200 with results maps to an ok result with context, sources and images', async () => {
    reply(200, {
        results: [
            { document_id: 'doc-12345678-aaaa', content: 'alpha', similarity: 0.9, metadata: { filename: 'a.pdf' } },
            { document_id: 'doc-12345678-aaaa', content: 'beta', similarity: 0.8 },
            { document_id: 'short', content: 'gamma', similarity: 0.7 },
        ],
        source_images: [{ url: 'https://example.test/i.png', name: 'i', type: 'image/png' }],
    });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(
        result.context,
        '[Context from document doc-12345678-aaaa]: alpha\n\n[Context from document doc-12345678-aaaa]: beta\n\n[Context from document short]: gamma'
    );
    assert.deepEqual(result.sources, [
        { id: 'doc-12345678-aaaa', name: 'Document doc-1234', similarity: 0.8 },
        { id: 'short', name: 'Document short', similarity: 0.7 },
    ]);
    assert.deepEqual(result.source_images, [{ url: 'https://example.test/i.png', name: 'i', type: 'image/png' }]);
});

test('source names come from metadata filename, then name, then a short id', async () => {
    reply(200, {
        results: [
            { document_id: 'aaaaaaaa-1', content: 'x', similarity: 0.5, metadata: { filename: 'a.pdf' } },
            { document_id: 'bbbbbbbb-2', content: 'y', similarity: 0.4, metadata: { name: 'named' } },
        ],
    });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(
        result.sources.map((s) => s.name),
        ['a.pdf', 'named']
    );
});

test('200 with no results is ok with an empty context', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const result = await client.query('q', 'token-placeholder');
    assert.deepEqual(result, { ok: true, context: '', sources: [], source_images: [], serverQueryRewrite: false });
});

test('401 gives unauthorized', async () => {
    reply(401, { error: 'unauthorized' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'unauthorized' });
});

test('403 gives unauthorized', async () => {
    reply(403, { error: 'forbidden' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'unauthorized' });
});

test('503 gives unavailable', async () => {
    reply(503, { error: 'knowledge_base_unavailable' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'unavailable' });
});

test('413 prompt_budget_exceeded gives prompt_too_long with the registry message (05.2.1 WR-05)', async () => {
    reply(413, { error: 'prompt_budget_exceeded', message: 'The question and conversation are too long to answer.' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), {
        ok: false,
        reason: 'prompt_too_long',
        message: 'The question and conversation are too long to answer.',
    });
});

test('413 without the budget error code still gives error', async () => {
    reply(413, { error: 'payload_too_large' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'error' });
});

test('other statuses give error', async () => {
    reply(500, { error: 'boom' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'error' });
});

test('connection refused gives error', async () => {
    const closed = http.createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));
    const client = new RAGClient(`http://127.0.0.1:${port}/x`, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), { ok: false, reason: 'error' });
});

test('neither the token nor the api key is written to the console', async () => {
    reply(401, { error: 'unauthorized' });
    const lines: string[] = [];
    const origLog = console.log;
    const origErr = console.error;
    const origWarn = console.warn;
    const capture = (...args: unknown[]) => {
        lines.push(
            args
                .map((a) => {
                    if (typeof a === 'string') return a;
                    if (a instanceof Error) return `${a.message}\n${a.stack ?? ''}\n${JSON.stringify((a as any).config ?? {})}`;
                    try {
                        return JSON.stringify(a);
                    } catch {
                        return String(a);
                    }
                })
                .join(' ')
        );
    };
    console.log = capture;
    console.error = capture;
    console.warn = capture;
    try {
        const client = new RAGClient(baseUrl, 'key-placeholder');
        await client.query('q', 'secret-token-placeholder');
    } finally {
        console.log = origLog;
        console.error = origErr;
        console.warn = origWarn;
    }
    assert.equal(lines.some((l) => l.includes('secret-token-placeholder')), false);
    assert.equal(lines.some((l) => l.includes('key-placeholder')), false);
});

const SERVER_CONTEXT = 'Reference notice line\n<documents>\n<doc id="c1" source="a.pdf">alpha</doc>\n</documents>\nEnd of reference material.';

test('a non-empty server-built context string is used as the context verbatim', async () => {
    reply(200, {
        results: [{ document_id: 'doc-12345678-aaaa', content: 'alpha', similarity: 0.9, metadata: { filename: 'a.pdf' } }],
        source_images: [{ url: 'https://example.test/i.png', name: 'i', type: 'image/png' }],
        context: SERVER_CONTEXT,
    });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.context, SERVER_CONTEXT);
    assert.deepEqual(result.sources, [{ id: 'doc-12345678-aaaa', name: 'a.pdf', similarity: 0.9 }]);
    assert.deepEqual(result.source_images, [{ url: 'https://example.test/i.png', name: 'i', type: 'image/png' }]);
});

for (const [label, value] of [
    ['an empty string', ''],
    ['a whitespace-only string', '   '],
    ['a number', 42],
    ['an object', { text: 'x' }],
    ['null', null],
] as const) {
    test(`a context field that is ${label} falls back to the per-result format`, async () => {
        reply(200, {
            results: [{ document_id: 'short', content: 'gamma', similarity: 0.7 }],
            context: value,
        });
        const client = new RAGClient(baseUrl, 'key-placeholder');
        const result = await client.query('q', 'token-placeholder');
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.equal(result.context, '[Context from document short]: gamma');
        assert.deepEqual(result.sources, [{ id: 'short', name: 'Document short', similarity: 0.7 }]);
        assert.deepEqual(result.source_images, []);
    });
}

const BINDING_A = 'AAAAAAAAAAAAAAAAAAAAAA';
const BINDING_B = 'BBBBBBBBBBBBBBBBBBBBBB';

test('scopeTokenBinding is the first 22 characters of base64url SHA-256 over the token', () => {
    const expected = createHash('sha256').update('token-placeholder', 'utf8').digest('base64url').slice(0, 22);
    assert.equal(scopeTokenBinding('token-placeholder'), expected);
    assert.equal(scopeTokenBinding('token-placeholder').length, 22);
    assert.notEqual(scopeTokenBinding('token-placeholder'), scopeTokenBinding('other-token-placeholder'));
});

test('without history the body has no history key', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('q', 'token-placeholder', 'user-id-placeholder', undefined);
    assert.deepEqual(seen[0].body, { query: 'q', userId: 'user-id-placeholder', matchCount: 5 });
    assert.equal('history' in seen[0].body, false);
});

test('history is sent with at most the last 6 turns, each cut to 1,000 characters, bindings unchanged', async () => {
    reply(200, { results: [] });
    const turns: HistoryTurn[] = [];
    for (let i = 0; i < 8; i++) {
        turns.push({ role: i % 2 === 0 ? 'user' : 'assistant', content: `turn ${i} ` + 'x'.repeat(i === 7 ? 1500 : 3), binding: i % 3 === 0 ? BINDING_B : BINDING_A });
    }
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('q', 'token-placeholder', 'user-id-placeholder', turns);
    const history = seen[0].body.history;
    assert.equal(history.length, 6);
    assert.deepEqual(history.map((h: HistoryTurn) => h.content.slice(0, 6)), ['turn 2', 'turn 3', 'turn 4', 'turn 5', 'turn 6', 'turn 7']);
    assert.deepEqual(history.map((h: HistoryTurn) => h.binding), turns.slice(2).map((t) => t.binding));
    assert.deepEqual(history.map((h: HistoryTurn) => h.role), turns.slice(2).map((t) => t.role));
    assert.equal(history[5].content.length, 1000);
    assert.ok(history.every((h: HistoryTurn) => h.content.length <= 1000));
    assert.equal(seen[0].body.query, 'q');
    assert.equal(seen[0].body.matchCount, 5);
});

test('history keeps only user and assistant turns and drops empty ones', async () => {
    reply(200, { results: [] });
    const turns = [
        { role: 'system', content: 'sys', binding: BINDING_A },
        { role: 'user', content: 'first question', binding: BINDING_A },
        { role: 'tool', content: 'tool out', binding: BINDING_A },
        { role: 'assistant', content: '', binding: BINDING_A },
        { role: 'assistant', content: 'first answer', binding: BINDING_A },
    ] as unknown as HistoryTurn[];
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.query('q', 'token-placeholder', undefined, turns);
    assert.deepEqual(seen[0].body.history, [
        { role: 'user', content: 'first question', binding: BINDING_A },
        { role: 'assistant', content: 'first answer', binding: BINDING_A },
    ]);
});

test('serverQueryRewrite is true only for x-rag-server-query-rewrite: 1', async () => {
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const payload = {
        results: [{ document_id: 'short', content: 'gamma', similarity: 0.7 }],
        source_images: [{ url: 'https://example.test/i.png', name: 'i', type: 'image/png' }],
    };
    reply(200, payload, { 'x-rag-server-query-rewrite': '1' });
    const on = await client.query('q', 'token-placeholder');
    assert.equal(on.ok, true);
    if (!on.ok) return;
    assert.equal(on.serverQueryRewrite, true);
    assert.equal(on.context, '[Context from document short]: gamma');
    assert.deepEqual(on.source_images, payload.source_images);

    reply(200, { results: [] }, { 'x-rag-server-query-rewrite': '1' });
    const emptyOn = await client.query('q', 'token-placeholder');
    assert.equal(emptyOn.ok && emptyOn.serverQueryRewrite, true);

    for (const headers of [{}, { 'x-rag-server-query-rewrite': '0' }, { 'x-rag-server-query-rewrite': 'true' }, { 'x-rag-server-query-rewrite': '1 ' + 'x' }]) {
        reply(200, payload, headers);
        const off = await client.query('q', 'token-placeholder');
        assert.equal(off.ok, true);
        if (!off.ok) return;
        assert.equal(off.serverQueryRewrite, false);
    }
});

test('history content is never written to the console', async () => {
    reply(200, { results: [] });
    const lines: string[] = [];
    const origLog = console.log;
    console.log = (...args: unknown[]) => lines.push(args.map(String).join(' '));
    try {
        const client = new RAGClient(baseUrl, 'key-placeholder');
        await client.query('q', 'token-placeholder', undefined, [{ role: 'user', content: 'history-marker-placeholder', binding: BINDING_A }]);
    } finally {
        console.log = origLog;
    }
    assert.equal(lines.some((l) => l.includes('history-marker-placeholder')), false);
});

const TRACE_ID = '0123456789abcdef0123456789abcdef';

test('query returns the traceId of the app answer with results', async () => {
    reply(200, { results: [{ document_id: 'short', content: 'gamma', similarity: 0.7 }], traceId: TRACE_ID });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.traceId, TRACE_ID);
});

test('query returns the traceId of an empty answer', async () => {
    reply(200, { results: [], traceId: TRACE_ID });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    assert.deepEqual(await client.query('q', 'token-placeholder'), {
        ok: true,
        context: '',
        sources: [],
        source_images: [],
        serverQueryRewrite: false,
        traceId: TRACE_ID,
    });
});

for (const [label, value] of [
    ['absent (older app)', undefined],
    ['not a string', 42],
    ['not 32 lower-case hex', 'ABCDEF0123456789ABCDEF0123456789'],
] as const) {
    test(`query leaves traceId undefined when it is ${label}`, async () => {
        reply(200, { results: [{ document_id: 'short', content: 'gamma', similarity: 0.7 }], ...(value === undefined ? {} : { traceId: value }) });
        const client = new RAGClient(baseUrl, 'key-placeholder');
        const result = await client.query('q', 'token-placeholder');
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.equal(result.traceId, undefined);
        assert.equal('traceId' in result, false);
    });
}

test('reportTiming posts the numbers to the voice-timing path with the api key and scope token', async () => {
    reply(202, { accepted: true });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    await client.reportTiming(TRACE_ID, { ttft_ms: 840, pre_generation_ms: 310 }, 'token-placeholder');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].method, 'POST');
    assert.equal(seen[0].url, '/api/internal/voice-timing');
    assert.equal(seen[0].headers['x-api-key'], 'key-placeholder');
    assert.equal(seen[0].headers['x-rag-scope-token'], 'token-placeholder');
    assert.match(String(seen[0].headers['content-type']), /application\/json/);
    assert.deepEqual(seen[0].body, { traceId: TRACE_ID, ttft_ms: 840, pre_generation_ms: 310 });
});

test('reportTiming resolves without throwing on a 500 answer', async () => {
    reply(500, { error: 'Internal Server Error' });
    const client = new RAGClient(baseUrl, 'key-placeholder');
    const quietDebug = console.debug;
    console.debug = () => {};
    try {
        await assert.doesNotReject(client.reportTiming(TRACE_ID, { ttft_ms: 1, pre_generation_ms: 0 }, 'token-placeholder'));
    } finally {
        console.debug = quietDebug;
    }
    assert.equal(seen.length, 1);
});

test('reportTiming resolves without throwing on a refused connection', async () => {
    const closed = http.createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));
    const client = new RAGClient(`http://127.0.0.1:${port}/api/internal/voice-rag`, 'key-placeholder');
    const quietDebug = console.debug;
    console.debug = () => {};
    try {
        await assert.doesNotReject(client.reportTiming(TRACE_ID, { ttft_ms: 1, pre_generation_ms: 0 }, 'token-placeholder'));
    } finally {
        console.debug = quietDebug;
    }
});

test('reportTiming resolves after its short timeout when the server never answers', async () => {
    seen = [];
    respond = () => {};
    const client = new RAGClient(baseUrl, 'key-placeholder', { timingTimeoutMs: 100 });
    const lines: unknown[][] = [];
    const quietDebug = console.debug;
    console.debug = (...args: unknown[]) => {
        lines.push(args);
    };
    const started = Date.now();
    try {
        await assert.doesNotReject(client.reportTiming(TRACE_ID, { ttft_ms: 1, pre_generation_ms: 0 }, 'token-placeholder'));
    } finally {
        console.debug = quietDebug;
    }
    assert.ok(Date.now() - started < 2000);
    assert.equal(lines.length, 1);
    const text = JSON.stringify(lines[0]);
    assert.equal(text.includes('token-placeholder'), false);
    assert.equal(text.includes('key-placeholder'), false);
    assert.match(text, /"failures":1/);
});

// Phase 5.2.1 D-76, D-87: calculation offer, voice-calc calls and the agent window

const CHUNK_A = '11111111-1111-4111-8111-111111111111';
const CHUNK_B = '22222222-2222-4222-8222-222222222222';
const TOOL_SCHEMA = { type: 'object', properties: { steps: { type: 'array' } }, required: ['steps'] };
const CALC_OFFER = {
    offered: true,
    check: true,
    sources: [
        { alias: 'S1', chunk_id: CHUNK_A },
        { alias: 'S2', chunk_id: CHUNK_B },
    ],
    tool_schema: TOOL_SCHEMA,
};
const CALC_RESULTS = [
    { document_id: 'doc-a', chunk_id: CHUNK_A, content: 'alpha 10', similarity: 0.9 },
    { document_id: 'doc-b', chunk_id: CHUNK_B, content: 'beta 20', similarity: 0.8 },
];

function quietDebug<T>(fn: () => Promise<T>): Promise<T> {
    const saved = console.debug;
    console.debug = () => {};
    return fn().finally(() => {
        console.debug = saved;
    });
}

test('a response without calc keeps today\'s context string and carries no calc data', async () => {
    reply(200, { results: CALC_RESULTS });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.context, '[Context from document doc-a]: alpha 10\n\n[Context from document doc-b]: beta 20');
    assert.equal('calc' in result, false);
});

test('a response with calc labels each result with its alias and exposes offered, check, sources and tool_schema', async () => {
    reply(200, { results: CALC_RESULTS, calc: CALC_OFFER });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.context, '[S1] [Context from document doc-a]: alpha 10\n\n[S2] [Context from document doc-b]: beta 20');
    assert.deepEqual(result.calc, CALC_OFFER);
});

test('with calc and a server context string the context is used as returned', async () => {
    reply(200, { results: CALC_RESULTS, calc: CALC_OFFER, context: SERVER_CONTEXT });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    const result = await client.query('q', 'token-placeholder');
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.context, SERVER_CONTEXT);
    assert.deepEqual(result.calc, CALC_OFFER);
});

for (const [label, calc] of [
    ['offered false', { ...CALC_OFFER, offered: false }],
    ['no tool schema', { ...CALC_OFFER, tool_schema: null }],
    ['check not boolean', { ...CALC_OFFER, check: 'yes' }],
    ['a source without a valid alias', { ...CALC_OFFER, sources: [{ alias: 'X1', chunk_id: CHUNK_A }] }],
    ['not an object', 'calc'],
] as const) {
    test(`a calc member with ${label} is ignored`, async () => {
        reply(200, { results: CALC_RESULTS, calc });
        const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
        const result = await client.query('q', 'token-placeholder');
        assert.equal(result.ok, true);
        if (!result.ok) return;
        assert.equal('calc' in result, false);
        assert.equal(result.context, '[Context from document doc-a]: alpha 10\n\n[Context from document doc-b]: beta 20');
    });
}

const CALC_REQUEST = { operands: [{ name: 'a', value: '10', source: { kind: 'chunk', alias: 'S1' } }], steps: [], result: 'a' };
const CALC_RESULT = { status: 'ok', value: '10', unit: null, steps: [], reject_reason: null };

test('executeCalc posts the execute body to voice-calc with the api key and scope token', async () => {
    reply(200, { result: CALC_RESULT });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    const result = await client.executeCalc(CALC_REQUEST, 'synthetic question', CALC_OFFER.sources, 'token-placeholder');
    assert.deepEqual(result, CALC_RESULT);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, '/api/internal/voice-calc');
    assert.equal(seen[0].headers['x-api-key'], 'key-placeholder');
    assert.equal(seen[0].headers['x-rag-scope-token'], 'token-placeholder');
    assert.deepEqual(seen[0].body, { action: 'execute', question: 'synthetic question', request: CALC_REQUEST, sources: CALC_OFFER.sources });
});

test('checkCalc posts the check body and returns checks, notices and replacement', async () => {
    const check = { checks: [{ status: 'corrected', stated: '12', recomputed: '10' }], notices: [], replacement: { start: 4, end: 6, text: '10' } };
    reply(200, { check });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    const traces = [{ origin: 'tool' as const, request: CALC_REQUEST, result: CALC_RESULT, anchor_offset: 0 }];
    const result = await client.checkCalc('Sum 12 [S1].', traces, 'synthetic question', CALC_OFFER.sources, 'token-placeholder');
    assert.deepEqual(result, check);
    assert.equal(seen[0].url, '/api/internal/voice-calc');
    assert.equal(seen[0].headers['x-rag-scope-token'], 'token-placeholder');
    assert.deepEqual(seen[0].body, { action: 'check', question: 'synthetic question', answer_text: 'Sum 12 [S1].', traces, sources: CALC_OFFER.sources });
});

test('checkCalc yields null when the route answers check null (check switch off)', async () => {
    reply(200, { check: null });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    assert.equal(await client.checkCalc('text', [], 'q', [], 'token-placeholder'), null);
});

for (const status of [400, 404, 500, 503]) {
    test(`a ${status} answer from voice-calc yields null and a counted failure`, async () => {
        reply(status, { error: 'x' });
        const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
        const lines: unknown[][] = [];
        const saved = console.debug;
        console.debug = (...args: unknown[]) => {
            lines.push(args);
        };
        try {
            assert.equal(await client.executeCalc(CALC_REQUEST, 'q', CALC_OFFER.sources, 'token-placeholder'), null);
            assert.equal(await client.checkCalc('text', [], 'q', CALC_OFFER.sources, 'token-placeholder'), null);
        } finally {
            console.debug = saved;
        }
        assert.equal(client.calcFailureCount(), 2);
        const text = JSON.stringify(lines);
        assert.match(text, /"failures":2/);
        assert.equal(text.includes('token-placeholder'), false);
        assert.equal(text.includes('synthetic'), false);
    });
}

test('a malformed voice-calc answer yields null', async () => {
    reply(200, { result: 'not an object' });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: null });
    assert.equal(await quietDebug(() => client.executeCalc(CALC_REQUEST, 'q', [], 'token-placeholder')), null);
    reply(200, { check: { checks: 'x' } });
    assert.equal(await quietDebug(() => client.checkCalc('text', [], 'q', [], 'token-placeholder')), null);
});

test('with a context length the voice-rag body carries modelContextLength and historyTokens', async () => {
    reply(200, { results: [] });
    const client = new RAGClient(baseUrl, 'key-placeholder', { contextLength: 32768 });
    await client.query('q', 'token-placeholder', 'user-id-placeholder', undefined, 420);
    assert.deepEqual(seen[0].body, { query: 'q', userId: 'user-id-placeholder', matchCount: 5, modelContextLength: 32768, historyTokens: 420 });
    await client.query('q', 'token-placeholder', 'user-id-placeholder');
    assert.deepEqual(seen[1]?.body ?? seen[0].body, { query: 'q', userId: 'user-id-placeholder', matchCount: 5, modelContextLength: 32768, historyTokens: 0 });
});

test('VOICE_AGENT_CONTEXT_LENGTH sets the window; unset or invalid leaves the body as today', async () => {
    const saved = process.env.VOICE_AGENT_CONTEXT_LENGTH;
    const savedWarn = console.warn;
    console.warn = () => {};
    try {
        process.env.VOICE_AGENT_CONTEXT_LENGTH = '16384';
        reply(200, { results: [] });
        await new RAGClient(baseUrl, 'key-placeholder').query('q', 'token-placeholder', undefined, undefined, 7);
        assert.deepEqual(seen[0].body, { query: 'q', matchCount: 5, modelContextLength: 16384, historyTokens: 7 });
        for (const value of [undefined, '', '0', '-5', 'abc', '1.5', '512', '20000000']) {
            if (value === undefined) delete process.env.VOICE_AGENT_CONTEXT_LENGTH;
            else process.env.VOICE_AGENT_CONTEXT_LENGTH = value;
            reply(200, { results: [] });
            await new RAGClient(baseUrl, 'key-placeholder').query('q', 'token-placeholder', undefined, undefined, 7);
            assert.deepEqual(seen[0].body, { query: 'q', matchCount: 5 }, `value ${String(value)}`);
        }
    } finally {
        if (saved === undefined) delete process.env.VOICE_AGENT_CONTEXT_LENGTH;
        else process.env.VOICE_AGENT_CONTEXT_LENGTH = saved;
        console.warn = savedWarn;
    }
});

test('parseContextLength accepts integers within the voice-rag range only', () => {
    assert.equal(parseContextLength('8192'), 8192);
    assert.equal(parseContextLength(' 1024 '), 1024);
    assert.equal(parseContextLength('10000000'), 10000000);
    for (const value of [undefined, '', '0', '1023', '10000001', 'abc', '2e4', '4096.0']) assert.equal(parseContextLength(value), null, String(value));
});
