import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DOC_TYPE_CHOICES, docTypeLabel } from '@/components/ui/doc-type-labels';
import { FakeDocument, FakeElement } from './helpers/html-fake-dom';
import { markedBlock } from './helpers/ingest-impact-harness';

const require = createRequire(import.meta.url);

interface StubCapture {
  method?: string;
  url?: string;
  headers: http.IncomingHttpHeaders;
}

function loadRagFetch() {
  return require('../../scripts/config-ui/rag-panels/rag-fetch.js') as {
    authMessage: (status: number, appUrl?: string, locale?: string) => string;
    buildRagFetchInit: (apiPath: string, init?: RequestInit) => { url: string; init: RequestInit };
    ragFetch: (apiPath: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; message?: string; body: unknown }>;
  };
}

function loadDocTypes() {
  return require('../../scripts/config-ui/rag-panels/doc-types.js') as {
    CONFIG_UI_DOC_TYPE_LABELS: Record<'en' | 'zh' | 'it', Record<string, string>>;
    buildUploadForm: (file: File, docType: string, pickerEnabled: boolean) => FormData;
    docTypeLabelForLocale: (id: string, locale: 'en' | 'zh' | 'it') => string;
  };
}

function loadQuarantine() {
  return require('../../scripts/config-ui/rag-panels/quarantine.js') as {
    buildQuarantineItemView: (item: Record<string, unknown>) => { filename: string; ruleIds: string; snippets: string[] };
  };
}

function loadEmbeddingProfiles() {
  return require('../../scripts/config-ui/rag-panels/embedding-profiles.js') as {
    formatActivationRefusal: (body: { reason?: string; error?: string }) => string;
    buildProfileRowView: (
      profile: Record<string, unknown>,
      options?: { chosenLanguages?: string[]; locale?: string },
    ) => { id: string; summary: string; evidence: string; languages: string[]; missingLanguages: string[]; servingMode: string | null };
  };
}

describe('RAG panel helpers', () => {
  it('authMessage: 401 sign in, 403 not an admin, 404 off, 503 retry, 5xx a next step, in en, zh and it', () => {
    const { authMessage } = loadRagFetch();
    const app = 'http://localhost:3000';
    expect(authMessage(401, app)).toContain(app);
    expect(authMessage(401, app)).toMatch(/sign in/i);
    expect(authMessage(403, app)).toContain('not an admin');
    expect(authMessage(403, app)).not.toMatch(/sign in to/i);
    expect(authMessage(404, app)).toContain('not available in this deployment');
    expect(authMessage(503, app)).toMatch(/retry/i);
    expect(authMessage(500, app)).toContain('(500)');
    expect(authMessage(500, app)).toContain('Reload panel');
    expect(authMessage(418, app)).toBe('Request failed (418).');
    expect(authMessage(403, app, 'zh')).toContain('不是这里的管理员');
    expect(authMessage(404, app, 'it')).toContain('non è disponibile');
    expect(authMessage(500, app, 'zh')).toContain('500');
  });

  it('buildRagFetchInit uses same-origin credentials and does not add Authorization', () => {
    const { buildRagFetchInit } = loadRagFetch();
    const { url, init } = buildRagFetchInit('admin/quarantine', { method: 'GET' });
    expect(url).toBe('/api/rag/admin/quarantine');
    expect(init.credentials).toBe('same-origin');
    expect(init.headers).toMatchObject({ Accept: 'application/json', 'Content-Type': 'application/json' });
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('Config UI label table matches doc-type-labels.ts for zh, en and it', () => {
    const { CONFIG_UI_DOC_TYPE_LABELS, docTypeLabelForLocale } = loadDocTypes();
    for (const locale of ['en', 'zh', 'it'] as const) {
      for (const id of DOC_TYPE_CHOICES) {
        expect(docTypeLabelForLocale(id, locale)).toBe(docTypeLabel(id, locale));
        expect(CONFIG_UI_DOC_TYPE_LABELS[locale][id]).toBe(docTypeLabel(id, locale));
      }
    }
  });

  it('buildUploadForm omits doc_type when the picker is disabled', () => {
    const { buildUploadForm } = loadDocTypes();
    const file = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    const legacy = buildUploadForm(file, 'invoice_receipt', false);
    expect(legacy.has('doc_type')).toBe(false);
    const unified = buildUploadForm(file, 'contract_legal', true);
    expect(unified.get('doc_type')).toBe('contract_legal');
  });

  it('quarantine view model keeps snippets as plain text fields', () => {
    const { buildQuarantineItemView } = loadQuarantine();
    const view = buildQuarantineItemView({
      filename: '<img onerror=alert(1)>',
      rule_ids: ['xss'],
      snippets: ['<script>alert(1)</script>', 'ok'],
    });
    expect(view.filename).toBe('<img onerror=alert(1)>');
    expect(view.snippets[0]).toBe('<script>alert(1)</script>');
    expect(view.ruleIds).toContain('xss');
  });

  it('formatActivationRefusal surfaces activation_refused reasons', () => {
    const { formatActivationRefusal } = loadEmbeddingProfiles();
    expect(formatActivationRefusal({ reason: 'activation_refused: incomplete' })).toBe(
      'activation_refused: incomplete',
    );
    expect(formatActivationRefusal({ error: 'Activation refused', reason: 'activation_refused: unknown_profile' })).toBe(
      'activation_refused: unknown_profile',
    );
  });

  it('embedding profile row view summarizes completeness', () => {
    const { buildProfileRowView } = loadEmbeddingProfiles();
    const row = buildProfileRowView({
      id: 'openai.text-3-small',
      status: 'backfilling',
      dims: 1536,
      has_evidence: true,
      completeness: { state: 'measured', percent: 42 },
    });
    expect(row.id).toBe('openai.text-3-small');
    expect(row.summary).toContain('1536');
    expect(row.evidence).toMatch(/yes/i);
  });
});

describe('config-server /api/rag proxy', () => {
  let root: string;
  let stub: http.Server;
  let stubPort: number;
  let configServer: http.Server;
  let configPort: number;
  let lastStub: StubCapture | null;

  function configCall(method: string, urlPath: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
    const uiHeaders =
      method === 'GET' || method === 'HEAD'
        ? {}
        : { 'x-config-ui': '1', Origin: `http://127.0.0.1:${configPort}` };
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: configPort,
          method,
          path: urlPath,
          headers: {
            Host: `127.0.0.1:${configPort}`,
            ...uiHeaders,
            ...headers,
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
        },
      );
      req.on('error', reject);
      req.end();
    });
  }

  beforeAll(async () => {
    stub = http.createServer((req, res) => {
      lastStub = { method: req.method, url: req.url, headers: req.headers };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, stub: true }));
    });
    await new Promise<void>((resolve) => stub.listen(0, '127.0.0.1', resolve));
    stubPort = (stub.address() as AddressInfo).port;

    root = fs.mkdtempSync(path.join(os.tmpdir(), 'rag-proxy-'));
    fs.writeFileSync(
      path.join(root, '.env.local'),
      ['NEXT_PUBLIC_APP_NAME=Demo', `MYRAG_APP_URL=http://127.0.0.1:${stubPort}`, ''].join('\n'),
    );
    process.env.MYRAG_CONFIG_ROOT = root;
    process.env.MYRAG_APP_URL = `http://127.0.0.1:${stubPort}`;
    const modPath = require.resolve('../../scripts/config-server.js');
    delete require.cache[modPath];
    const mod = require('../../scripts/config-server.js') as { server: http.Server };
    configServer = mod.server;
    await new Promise<void>((resolve) => configServer.listen(0, '127.0.0.1', resolve));
    configPort = (configServer.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise((resolve) => configServer.close(resolve));
    await new Promise((resolve) => stub.close(resolve));
    delete process.env.MYRAG_CONFIG_ROOT;
    delete process.env.MYRAG_APP_URL;
  });

  it('forwards Cookie and Authorization to the stub unchanged', async () => {
  const cookie = 'admin_session=signed-value';
    lastStub = null;
    const a = await configCall('GET', '/api/rag/admin/quarantine', { Cookie: cookie });
    expect(a.status).toBe(200);
    expect(lastStub).not.toBeNull();
    expect(lastStub!.headers.cookie).toBe(cookie);
    expect(JSON.parse(a.body).stub).toBe(true);

    lastStub = null;
    const bearer = 'Bearer ey.test.token';
    const b = await configCall('GET', '/api/rag/admin/embedding-profiles', { Authorization: bearer });
    expect(b.status).toBe(200);
    expect(lastStub).not.toBeNull();
    expect(lastStub!.headers.authorization).toBe(bearer);
  });

  it('forwards PATCH and DELETE for the identifier pattern routes with their method', async () => {
    const id = 'c0000000-0000-4000-8000-000000000001';
    for (const method of ['PATCH', 'DELETE']) {
      lastStub = null;
      const reply = await configCall(method, `/api/rag/admin/identifier-patterns/${id}`);
      expect(reply.status).toBe(200);
      expect(lastStub).not.toBeNull();
      expect(lastStub!.method).toBe(method);
      expect(lastStub!.url).toBe(`/api/rag/admin/identifier-patterns/${id}`);
    }
  });

  it('does not invent credentials when the browser sends none', async () => {
    lastStub = null;
    const reply = await configCall('GET', '/api/rag/admin/quarantine');
    expect(reply.status).toBe(200);
    expect(lastStub).not.toBeNull();
    expect(lastStub!.headers.cookie).toBeUndefined();
    expect(lastStub!.headers.authorization).toBeUndefined();
  });

  it('refuses encoded dot segments with 400', async () => {
    lastStub = null;
    const reply = await configCall('GET', '/api/rag/%2e%2e/config');
    expect(reply.status).toBe(400);
    expect(lastStub).toBeNull();
  });

  it('refuses double-encoded dot segments that URL resolution would escape /api/rag', async () => {
    lastStub = null;
    const reply = await configCall('GET', '/api/rag/%252e%252e/admin/quarantine');
    expect(reply.status).toBe(400);
    expect(lastStub).toBeNull();
  });
});

describe('config-server static guards', () => {
  it('registers the RAG proxy and keeps withAuthHeaders usage', () => {
    const source = fs.readFileSync('scripts/config-server.js', 'utf8');
    expect(source).toContain("app.all('/api/rag/*path'");
    expect(source.match(/withAuthHeaders/g)?.length ?? 0).toBeGreaterThanOrEqual(10);
    expect(source).not.toMatch(/console\.log\([^)]*Cookie/i);
  });

  it('index.html mounts rag panel scripts', () => {
    const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');
    expect(html).toContain('rag-panels/rag-fetch.js');
    expect(html).toContain('rag-panels/doc-types.js');
    expect(html).toContain('rag-panels/quarantine.js');
    expect(html).toContain('rag-panels/embedding-profiles.js');
    expect(html).toContain('rag-administration');
  });

  it('rag panel scripts avoid browser token storage patterns', () => {
    const dir = path.join('scripts/config-ui/rag-panels');
    const merged = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
    expect(merged).not.toMatch(/sessionStorage|localStorage|anonKey|auth\/v1\/token/);
  });

  it('quarantine panel does not use innerHTML', () => {
    const source = fs.readFileSync('scripts/config-ui/rag-panels/quarantine.js', 'utf8');
    expect(source).not.toContain('innerHTML');
  });
});
const PROFILES_HTML = (() => {
  const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');
  const start = html.indexOf('<section id="rag-administration-profiles"');
  return html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
})();

type Json = Record<string, unknown>;

function profile(id: string, provider: string, model: string, extra: Json = {}): Json {
  return { id, provider, model, dims: 1024, storage: 'halfvec', status: 'available', has_evidence: false, supportedLanguages: ['zh', 'en', 'it'], ...extra };
}

const LIST_ANSWER = {
  success: true,
  switch: 'on',
  active: 'openai-3-small-1536',
  profiles: [
    profile('openai-3-small-1536', 'openai', 'text-embedding-3-small', { dims: 1536, storage: 'legacy_column', status: 'active' }),
    profile('bge-m3-1024', 'bge-m3', 'BAAI/bge-m3', { servingMode: 'sidecar' }),
    profile('voyage-finance-2-1024', 'voyage', 'voyage-finance-2', { supportedLanguages: ['en'] }),
  ],
};

function loadProfilesPage(options: { locale?: string; supported?: string; reply?: { status: number; body?: unknown } } = {}) {
  const doc = new FakeDocument();
  const tab = doc.createElement('div');
  tab.id = 'rag-administration';
  doc.body.appendChild(tab);
  const settings = doc.createElement('div');
  tab.appendChild(settings);
  settings.innerHTML = markedBlock('rag-phase032-settings');
  (doc.getElementById('RAG_SUPPORTED_LANGUAGES') as FakeElement).value = options.supported ?? 'zh,en,it';
  (doc.getElementById('RAG_BGE_M3_SERVING') as FakeElement).value = 'hosted';
  const holder = doc.createElement('div');
  tab.appendChild(holder);
  holder.innerHTML = PROFILES_HTML;
  doc.innerHtmlWrites = 0;
  const calls: string[] = [];
  const reply = options.reply ?? { status: 200, body: LIST_ANSWER };
  const context: Json = {
    document: doc,
    console: { log() {}, error() {}, warn() {}, info() {}, debug() {} },
    navigator: { language: options.locale ?? 'en-US' },
    location: { origin: 'http://config.local', search: '', hash: '' },
    setTimeout,
    clearTimeout,
    URLSearchParams,
    ragFetch: async (apiPath: string) => {
      calls.push(apiPath);
      const ok = reply.status >= 200 && reply.status < 300;
      return { ok, status: reply.status, message: ok ? undefined : 'Sign in to the main app first.', body: JSON.parse(JSON.stringify(reply.body ?? null)) };
    },
    authMessage: () => 'Sign in to the main app first.',
  };
  context.window = context;
  vm.createContext(context);
  const file = 'scripts/config-ui/rag-panels/embedding-profiles.js';
  new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }).runInContext(context);
  const root = doc.getElementById('rag-administration-profiles') as FakeElement;
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    doc,
    root,
    calls,
    async init() {
      (context.initEmbeddingProfilesPanel as () => void)();
      await flush();
    },
    card: (id: string) => {
      const found = root.querySelectorAll('article').find((el) => el.querySelector('h4')?.textContent.startsWith(id));
      if (!found) throw new Error('no card for ' + id);
      return found;
    },
  };
}

const lines = (card: FakeElement) => card.querySelectorAll('p').map((el) => el.textContent);

describe('Embedding profiles panel: declared languages and BGE-M3 serving', () => {
  it('row view carries declared languages, the chosen languages it misses and the serving mode, with the summary unchanged', () => {
    const { buildProfileRowView } = loadEmbeddingProfiles();
    const bge = buildProfileRowView(profile('bge-m3-1024', 'bge-m3', 'BAAI/bge-m3', { servingMode: 'hosted' }), { chosenLanguages: ['zh', 'en', 'it'] });
    expect(bge.summary).toBe('available · 1024 dims · not measured');
    expect(bge.languages).toEqual(['zh', 'en', 'it']);
    expect(bge.missingLanguages).toEqual([]);
    expect(bge.servingMode).toBe('hosted');
    const narrow = buildProfileRowView(profile('voyage-finance-2-1024', 'voyage', 'voyage-finance-2', { supportedLanguages: ['en'] }), {
      chosenLanguages: ['zh', 'en', 'it'],
    });
    expect(narrow.missingLanguages).toEqual(['zh', 'it']);
    expect(narrow.servingMode).toBeNull();
    expect(buildProfileRowView(profile('x', 'openai', 'm', { supportedLanguages: ['en'] }), { chosenLanguages: [] }).missingLanguages).toEqual([]);
    expect(buildProfileRowView(profile('x', 'openai', 'm', { supportedLanguages: undefined }), {}).languages).toEqual([]);
  });

  it('every card shows the declared languages by native name and code; only the BGE-M3 card shows the serving mode', async () => {
    const page = loadProfilesPage();
    await page.init();
    expect(page.calls).toEqual(['admin/embedding-profiles?completeness=true']);
    const bge = page.card('bge-m3-1024');
    expect(lines(bge)).toContain('Languages: 中文 (zh), English (en), Italiano (it)');
    expect(lines(bge)).toContain('Served by: the sidecar, in-house');
    const zhName = bge.querySelectorAll('span').find((el) => el.textContent === '中文');
    expect(zhName?.getAttribute('lang')).toBe('zh');
    expect(bge.querySelectorAll('[translate="no"]').map((el) => el.textContent)).toEqual(['zh', 'en', 'it']);
    for (const id of ['openai-3-small-1536', 'voyage-finance-2-1024']) {
      expect(lines(page.card(id)).some((text) => text.startsWith('Served by'))).toBe(false);
    }
    expect(lines(page.card('openai-3-small-1536'))).toContain('available · 1024 dims · not measured'.replace('available', 'active').replace('1024', '1536'));
    expect(page.doc.innerHtmlWrites).toBe(0);
  });

  it('a profile missing a chosen language shows a warning line per language, with icon and word', async () => {
    const page = loadProfilesPage();
    await page.init();
    const warnings = page.card('voyage-finance-2-1024').querySelectorAll('[data-rag-profile-warning]');
    expect(warnings.map((el) => el.textContent)).toEqual([
      'Warning: Does not declare 中文, which this deployment supports.',
      'Warning: Does not declare Italiano, which this deployment supports.',
    ]);
    for (const line of warnings) {
      const icon = line.querySelector('i');
      expect(icon?.className).toContain('bi-exclamation-triangle');
      expect(icon?.className).toContain('text-warning');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(page.card('bge-m3-1024').querySelectorAll('[data-rag-profile-warning]')).toEqual([]);
  });

  it('shows no warning before languages are chosen', async () => {
    const page = loadProfilesPage({ supported: '' });
    await page.init();
    expect(page.root.querySelectorAll('[data-rag-profile-warning]')).toEqual([]);
  });

  it('renders zh and it strings, and server strings only as text', async () => {
    const zh = loadProfilesPage({ locale: 'zh-CN' });
    await zh.init();
    expect(lines(zh.card('bge-m3-1024'))).toContain('语言：中文 (zh)、English (en)、Italiano (it)');
    expect(lines(zh.card('bge-m3-1024'))).toContain('服务方式：侧车服务（本地）');
    const it_ = loadProfilesPage({ locale: 'it-IT' });
    await it_.init();
    expect(lines(it_.card('bge-m3-1024'))).toContain('Servito da: il sidecar, in sede');

    const hostile = '<img src=x onerror=alert(1)>';
    const xss = loadProfilesPage({
      reply: { status: 200, body: { ...LIST_ANSWER, profiles: [profile(hostile, 'voyage', 'voyage-finance-2', { supportedLanguages: [hostile] })] } },
    });
    await xss.init();
    expect(xss.root.querySelectorAll('img')).toEqual([]);
    expect(xss.root.textContent).toContain(hostile);
    expect(xss.doc.innerHtmlWrites).toBe(0);
  });

  it('moves the bge settings group under the list, keeps the select id, label and option values, and explains both modes', async () => {
    const page = loadProfilesPage();
    await page.init();
    const group = page.doc.querySelector('[data-rag-settings-group="bge"]')!;
    expect(page.root.querySelectorAll('[data-rag-settings-group="bge"]')).toHaveLength(1);
    const list = page.root.querySelector('[data-rag-profiles-list]')!;
    const host = group.parentElement!;
    expect(host.parentElement).toBe(list.parentElement);
    expect(host.parentElement!.children.indexOf(host)).toBeGreaterThan(host.parentElement!.children.indexOf(list));
    expect(host.querySelector('h4')?.textContent).toBe('Serving');
    expect(host.querySelectorAll('label').filter((l) => l.textContent.trim() === 'BGE-M3 serving')).toHaveLength(1);
    const select = page.doc.getElementById('RAG_BGE_M3_SERVING')!;
    expect(group.querySelector('label')?.getAttribute('for')).toBe('RAG_BGE_M3_SERVING');
    expect(select.querySelectorAll('option').map((o) => [o.getAttribute('value'), o.textContent])).toEqual([
      ['hosted', 'Hosted API'],
      ['sidecar', 'Sidecar, in-house'],
    ]);
    const help = page.doc.getElementById('rag-bge-m3-serving-help')!.textContent;
    expect(help).toMatch(/Hosted API: .*sent to the hosted API.*existing .*key\./);
    expect(help).toMatch(/Sidecar: .*stays on your servers.*never falls back to the hosted API\./);
    expect(help).toMatch(/no re-embedding/);
    expect(page.doc.innerHtmlWrites).toBe(0);
  });

  it('localizes the serving control in zh and it, keeping BGE-M3 untranslated', async () => {
    const zh = loadProfilesPage({ locale: 'zh-CN' });
    await zh.init();
    const zhSelect = zh.doc.getElementById('RAG_BGE_M3_SERVING')!;
    expect(zhSelect.querySelectorAll('option').map((o) => o.textContent)).toEqual(['托管 API', '侧车服务（本地）']);
    expect(zh.doc.getElementById('rag-bge-m3-serving-help')!.textContent).toMatch(/不会回退到托管 API/);
    const label = zh.doc.querySelector('label[for="RAG_BGE_M3_SERVING"]')!;
    expect(label.textContent.trim()).toBe('BGE-M3 服务方式');
    expect(label.querySelector('[translate="no"]')?.textContent).toBe('BGE-M3');
    const it_ = loadProfilesPage({ locale: 'it-IT' });
    await it_.init();
    expect(it_.doc.querySelector('label[for="RAG_BGE_M3_SERVING"]')!.textContent.trim()).toBe('Servizio di BGE-M3');
  });

  it('keeps the serving control usable when the list answers 401', async () => {
    const page = loadProfilesPage({ reply: { status: 401, body: { success: false } } });
    await page.init();
    expect(page.root.querySelector('[data-rag-profiles-status]')!.textContent).toMatch(/sign in/i);
    const select = page.doc.getElementById('RAG_BGE_M3_SERVING')!;
    expect(page.root.querySelectorAll('#RAG_BGE_M3_SERVING')).toHaveLength(1);
    expect(select.hasAttribute('disabled')).toBe(false);
  });

  it('init is idempotent: a second call reloads instead of mounting again', async () => {
    const page = loadProfilesPage();
    await page.init();
    await page.init();
    expect(page.calls).toHaveLength(2);
    expect(page.root.querySelectorAll('[data-rag-settings-group="bge"]')).toHaveLength(1);
    expect(page.root.querySelectorAll('h4').filter((el) => el.textContent === 'Serving')).toHaveLength(1);
    page.calls.length = 0;
    page.root.querySelector('[data-rag-profiles-refresh]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page.calls).toHaveLength(1);
  });

  it('the BGE-M3 card has only the existing Activate action', async () => {
    const page = loadProfilesPage();
    await page.init();
    expect(page.card('bge-m3-1024').querySelectorAll('button').map((b) => b.textContent)).toEqual(['Activate']);
    expect(page.card('openai-3-small-1536').querySelectorAll('button')).toEqual([]);
  });
});

const DOC_TYPES_HTML = (() => {
  const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');
  const start = html.indexOf('<section id="rag-administration-doc-types"');
  return html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
})();

function loadDocTypesPage(options: { locale?: string; load?: 'ok' | 'fail' | 'thrown'; failPutAt?: number; items?: Json[] } = {}) {
  const doc = new FakeDocument();
  const holder = doc.createElement('div');
  doc.body.appendChild(holder);
  holder.innerHTML = DOC_TYPES_HTML;
  const calls: { path: string; method: string; body?: string }[] = [];
  let puts = 0;
  const context: Json = {
    document: doc,
    console: { log() {}, error() {}, warn() {}, info() {}, debug() {} },
    navigator: { language: options.locale ?? 'en-US' },
    location: { origin: 'http://config.local', search: '', hash: '' },
    setTimeout,
    clearTimeout,
    URLSearchParams,
    ragFetch: async (apiPath: string, init?: { method?: string; body?: string }) => {
      const method = init?.method ?? 'GET';
      calls.push({ path: apiPath, method, body: init?.body });
      if (method === 'PUT') {
        puts += 1;
        if (options.failPutAt === puts) return { ok: false, status: 503, message: 'Temporarily unavailable.', body: null };
        return { ok: true, status: 200, body: { success: true } };
      }
      if (options.load === 'thrown') return { ok: false, thrown: true, status: 0, message: 'Cannot reach the server.', body: null };
      if (options.load === 'fail') return { ok: false, status: 503, message: 'Temporarily unavailable.', body: null };
      return { ok: true, status: 200, body: { items: options.items ?? [{ source_kind: 'tenant', doc_type: 'general' }] } };
    },
    authMessage: () => 'Sign in first.',
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['scripts/config-ui/rag-panels/rag-ui.js', 'scripts/config-ui/rag-panels/doc-types.js']) {
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }).runInContext(context);
  }
  const root = doc.getElementById('rag-administration-doc-types') as FakeElement;
  const flush = async () => {
    for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return {
    doc,
    root,
    calls,
    flush,
    async init() {
      (context.initDocTypesPanel as () => void)();
      await flush();
    },
    save: () => root.querySelector('[data-rag-doc-types-save]') as FakeElement,
    status: () => (root.querySelector('[data-rag-doc-types-status]') as FakeElement).textContent,
    labels: () => root.querySelectorAll('label').map((l) => l.textContent),
  };
}

describe('Doc types panel (MEDIUM: one instance, guarded Save, localized sources)', () => {
  it('a second menu visit reloads the same panel, so one Save click sends one request per source', async () => {
    const page = loadDocTypesPage();
    await page.init();
    await page.init();
    await page.init();
    page.calls.length = 0;
    page.save().click();
    await page.flush();
    expect(page.calls.filter((c) => c.method === 'PUT')).toHaveLength(6);
  });

  it('Save stays disabled while the load fails, and a thrown request ends the loading line', async () => {
    const page = loadDocTypesPage({ load: 'thrown' });
    await page.init();
    expect(page.status()).toBe('Cannot reach the server.');
    expect(page.save().disabled).toBe(true);
    page.save().click();
    await page.flush();
    expect(page.calls.filter((c) => c.method === 'PUT')).toEqual([]);
    expect(page.status()).not.toContain('Defaults saved');
  });

  it('Save is disabled during the save and enabled again after', async () => {
    const page = loadDocTypesPage();
    await page.init();
    expect(page.save().disabled).toBe(false);
    page.save().click();
    expect(page.save().disabled).toBe(true);
    page.save().click();
    await page.flush();
    expect(page.calls.filter((c) => c.method === 'PUT')).toHaveLength(6);
    expect(page.save().disabled).toBe(false);
    expect(page.status()).toBe('Defaults saved.');
  });

  it('a failure in the middle says which sources were saved and which were not', async () => {
    const page = loadDocTypesPage({ failPutAt: 3 });
    await page.init();
    page.save().click();
    await page.flush();
    expect(page.status()).toBe('Saved: Workspace default, Config UI upload. Not saved: Chat upload, Cloud connectors, Web scraper, Image upload. Temporarily unavailable.');
  });

  it('labels each source by name in en, zh and it, and an unknown source by its id in a code element', async () => {
    const en = loadDocTypesPage({ items: [{ source_kind: 'ai_to_rag', doc_type: 'general' }] });
    await en.init();
    expect(en.labels()).toEqual(['Workspace default', 'Config UI upload', 'Chat upload', 'Cloud connectors', 'Web scraper', 'Image upload', 'Source ai_to_rag']);
    expect(en.root.querySelector('label code')?.textContent).toBe('ai_to_rag');
    const zh = loadDocTypesPage({ locale: 'zh-CN' });
    await zh.init();
    expect(zh.labels()).toEqual(['工作区默认值', 'Config UI 上传', '聊天上传', '云端连接器', '网页抓取', '图片上传']);
    const it_ = loadDocTypesPage({ locale: 'it-IT', load: 'fail' });
    await it_.init();
    expect(it_.status()).toBe('Temporarily unavailable.');
    const it2 = loadDocTypesPage({ locale: 'it-IT' });
    await it2.init();
    expect(it2.labels()[0]).toBe('Predefinito dello spazio di lavoro');
  });
});

function loadRollbackPage(options: { locale?: string; previous?: string | null; rollback?: { status: number; body?: Json }; confirm?: boolean } = {}) {
  const doc = new FakeDocument();
  const holder = doc.createElement('div');
  doc.body.appendChild(holder);
  holder.innerHTML = PROFILES_HTML;
  const calls: { path: string; method: string }[] = [];
  const dialogs: Json[] = [];
  const list = {
    success: true,
    active: 'profile-b',
    profiles: [
      { id: 'profile-a', status: 'available', dims: 1536, has_evidence: true, previous_active_id: null },
      { id: 'profile-b', status: 'active', dims: 1024, has_evidence: true, previous_active_id: options.previous === undefined ? 'profile-a' : options.previous },
    ],
  };
  const context: Json = {
    document: doc,
    console: { log() {}, error() {}, warn() {}, info() {}, debug() {} },
    navigator: { language: options.locale ?? 'en-US' },
    location: { origin: 'http://config.local', search: '', hash: '' },
    setTimeout,
    clearTimeout,
    ragFetch: async (apiPath: string, init?: { method?: string }) => {
      calls.push({ path: apiPath, method: init?.method ?? 'GET' });
      if (apiPath.endsWith('/rollback')) {
        const reply = options.rollback ?? { status: 200, body: { success: true, restored: 'profile-a' } };
        return { ok: reply.status === 200, status: reply.status, body: reply.body ?? null };
      }
      return { ok: true, status: 200, body: JSON.parse(JSON.stringify(list)) };
    },
    authMessage: () => 'Sign in first.',
    ragUiConfirmDialog: async (_doc: unknown, opts: Json) => {
      dialogs.push(opts);
      if (options.confirm === false) return false;
      const outcome = await (opts.onConfirm as () => Promise<{ keepOpen?: boolean; message?: string } | null>)();
      if (outcome && outcome.keepOpen) {
        opts.lastError = outcome.message;
        return false;
      }
      return true;
    },
  };
  context.window = context;
  vm.createContext(context);
  const stub = context.ragUiConfirmDialog;
  const uiFile = 'scripts/config-ui/rag-panels/rag-ui.js';
  new vm.Script(fs.readFileSync(uiFile, 'utf8'), { filename: uiFile }).runInContext(context);
  context.ragUiConfirmDialog = stub;
  const file = 'scripts/config-ui/rag-panels/embedding-profiles.js';
  new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }).runInContext(context);
  const root = doc.getElementById('rag-administration-profiles') as FakeElement;
  const flush = async () => {
    for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return {
    root,
    calls,
    dialogs,
    flush,
    async init() {
      (context.initEmbeddingProfilesPanel as () => void)();
      await flush();
    },
    rollback: () => root.querySelector('[data-rag-profiles-rollback]') as FakeElement,
    status: () => root.querySelector('[data-rag-profiles-status]') as FakeElement,
  };
}

describe('Embedding profiles rollback (MEDIUM: confirmation naming the profile, refusal sentences)', () => {
  it('asks first, naming the profile that becomes active, and sends nothing when kept', async () => {
    const page = loadRollbackPage({ confirm: false });
    await page.init();
    page.rollback().click();
    await page.flush();
    expect(page.dialogs).toHaveLength(1);
    expect(page.dialogs[0].title).toBe('Make profile-a active again?');
    expect((page.dialogs[0].body as string[]).join(' ')).toContain('from profile-b to profile-a');
    expect(page.dialogs[0].runningLabel).toBe('Rolling back…');
    expect(page.dialogs[0].opener).toBe(page.rollback());
    expect(page.calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('rolls back after confirmation and reports the profile that is active again', async () => {
    const page = loadRollbackPage();
    await page.init();
    page.rollback().click();
    await page.flush();
    expect(page.calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['admin/embedding-profiles/rollback']);
    expect(page.status().textContent).toBe('profile-a is the active embedding profile again.');
  });

  it('is disabled when there is no previous profile', async () => {
    const page = loadRollbackPage({ previous: null });
    await page.init();
    expect(page.rollback().disabled).toBe(true);
    expect(page.rollback().getAttribute('title')).toBe('There is no previous profile to roll back to.');
  });

  it('shows a known refusal as a sentence in the dialog, in zh too', async () => {
    const page = loadRollbackPage({ rollback: { status: 409, body: { success: false, reason: 'rollback_refused: incomplete', missing_chunks: 12 } } });
    await page.init();
    page.rollback().click();
    await page.flush();
    expect(page.dialogs[0].lastError).toBe('12 chunks have no vector for this profile yet. Finish the re-embed, then try again.');
    const zh = loadRollbackPage({ locale: 'zh-CN', rollback: { status: 409, body: { success: false, reason: 'rollback_refused: no_previous' } } });
    await zh.init();
    expect(zh.rollback().textContent).toBe('回滚当前配置');
    zh.rollback().click();
    await zh.flush();
    expect(zh.dialogs[0].lastError).toBe('没有可回滚到的上一个配置。');
  });

  it('wraps an unknown refusal code in a code element inside a sentence', async () => {
    const page = loadRollbackPage({ rollback: { status: 409, body: { success: false, reason: 'rollback_refused: brand_new_reason' } } });
    await page.init();
    page.rollback().click();
    await page.flush();
    expect(page.status().textContent).toBe('The server refused with brand_new_reason.');
    expect(page.status().querySelector('code')?.textContent).toBe('brand_new_reason');
  });

  it('localizes the row summary, the active mark and the evidence line', async () => {
    const page = loadRollbackPage({ locale: 'it-IT' });
    await page.init();
    const texts = page.root.querySelectorAll('article').map((a) => a.textContent);
    expect(texts.join(' ')).toContain('profile-b (attivo)');
    expect(texts.join(' ')).toContain('attivo · 1024 dimensioni · non misurato');
    expect(texts.join(' ')).toContain('Sì, prove registrate');
  });
});
