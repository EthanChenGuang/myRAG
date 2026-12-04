import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

let root: string;
let server: http.Server;
let port: number;

function call(method: string, url: string, body?: unknown): Promise<{ status: number; body: string }> {
  const origin = `http://127.0.0.1:${port}`;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: url,
        headers: { Host: `127.0.0.1:${port}`, Origin: origin, 'X-Config-UI': '1', ...(payload ? { 'Content-Type': 'application/json' } : {}) },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

const envFile = () => fs.readFileSync(path.join(root, '.env.local'), 'utf8');

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'myrag-config-known-keys-'));
  fs.mkdirSync(path.join(root, 'public'), { recursive: true });
  fs.writeFileSync(path.join(root, '.env.local'), ['NEXT_PUBLIC_APP_NAME=Demo', 'RAG_PIPELINE=legacy', ''].join('\n'));
  process.env.MYRAG_CONFIG_ROOT = root;
  const mod = require('../../scripts/config-server.js') as { server: http.Server };
  server = mod.server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  delete process.env.MYRAG_CONFIG_ROOT;
});

describe('config server writes only known env names into .env.local (UI-REVIEW BLOCKER 1)', () => {
  it('GET /api/config lists the env names the UI may save', async () => {
    const reply = await call('GET', '/api/config');
    expect(reply.status).toBe(200);
    const data = JSON.parse(reply.body) as { knownEnvNames?: string[] };
    expect(data.knownEnvNames).toEqual(expect.arrayContaining(['RAG_PIPELINE', 'NEXT_PUBLIC_APP_NAME', 'OPENAI_API_KEY', 'EMBED_RATE_LIMIT']));
    expect(data.knownEnvNames).not.toContain('customAiLogoUrl');
  });

  it('drops names that are not env variables the UI manages, and still writes the known ones', async () => {
    const reply = await call('POST', '/api/config', {
      config: {
        NEXT_PUBLIC_APP_NAME: 'Renamed',
        reviewExpected: 'synthetic expected answer',
        pilotUser: 'pilot@example.test',
        SYNTHETIC_PANEL_FIELD: 'synthetic value',
        'review-filter-state': 'open',
      },
    });
    expect(reply.status).toBe(200);
    const written = envFile();
    expect(written).toContain('NEXT_PUBLIC_APP_NAME=Renamed');
    expect(written).toContain('RAG_PIPELINE=legacy');
    for (const junk of ['reviewExpected', 'pilotUser', 'SYNTHETIC_PANEL_FIELD', 'review-filter-state', 'synthetic', 'pilot@example.test']) {
      expect(written).not.toContain(junk);
    }
  });

  it('a hand-written unknown line already in the file is left as it is', async () => {
    fs.appendFileSync(path.join(root, '.env.local'), 'OPERATOR_CUSTOM_NAME=kept\n');
    const reply = await call('POST', '/api/config', { config: { NEXT_PUBLIC_APP_NAME: 'Again', OPERATOR_CUSTOM_NAME: 'changed' } });
    expect(reply.status).toBe(200);
    const written = envFile();
    expect(written).toContain('NEXT_PUBLIC_APP_NAME=Again');
    expect(written).toContain('OPERATOR_CUSTOM_NAME=kept');
  });
});

describe('known env name list', () => {
  it('covers every upper-case field id and updateConfig name the Config UI uses', () => {
    const { knownEnvNames } = require('../../scripts/config-known-env.js') as { knownEnvNames: () => Set<string> };
    const known = knownEnvNames();
    const html = fs.readFileSync(path.join(__dirname, '../../scripts/config-ui/index.html'), 'utf8');
    const fieldIds = [...html.matchAll(/<(?:input|select|textarea)\b[^>]*\bid="([A-Z][A-Z0-9_]*)"/g)].map((m) => m[1]!);
    const updated = [...html.matchAll(/updateConfig\(\s*'([A-Z][A-Z0-9_]*)'/g)].map((m) => m[1]!);
    expect([...new Set([...fieldIds, ...updated])].filter((name) => !known.has(name))).toEqual([]);
  });
});
