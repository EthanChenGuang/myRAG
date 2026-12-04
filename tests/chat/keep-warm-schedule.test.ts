import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');
const sql = fs.readFileSync(path.join(ROOT, 'supabase/optional/keep-warm-schedule.sql'), 'utf8');
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as { crons?: unknown };

describe('keep-warm scheduler recipes', () => {
  it('the pg_cron job reads the URL and the secret from Vault and pings GET /api/chat with the secret header', () => {
    const job = sql.slice(sql.indexOf("'rag-keep-warm-chat'"));
    expect(job).toContain('net.http_get(');
    expect(job).toContain("|| '/api/chat'");
    expect(job).toContain("'x-keep-warm-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'rag_keep_warm_secret')");
    expect(job).not.toContain('net.http_post');
  });

  it('holds no secret value: only placeholders, checked before anything is stored', () => {
    expect(sql).toContain("v_secret text := '<RAG_KEEP_WARM_SECRET>'");
    expect(sql).toContain("v_url text := '<APP_URL>'");
    expect(sql).toMatch(/v_secret LIKE '<%' OR length\(v_secret\) < 32/);
    expect(sql).not.toMatch(/[A-Za-z0-9_-]{32,}/);
  });

  it('adds no Vercel Cron entry to the committed vercel.json (Hobby plans allow only daily runs)', () => {
    expect(vercel.crons).toBeUndefined();
  });
});
