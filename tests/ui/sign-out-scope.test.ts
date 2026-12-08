import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

// N4: "Log out" ends only this device's session; the Supabase default scope is global and signs out every device.
describe('sign-out scope', () => {
  const calls = sourceFiles(path.join(root, 'src')).flatMap((file) => {
    const text = readFileSync(file, 'utf8');
    return [...text.matchAll(/\.auth\.signOut\(([^)]*)\)/g)].map((match) => ({ file: path.relative(root, file), args: match[1] }));
  });

  it('finds the AuthProvider sign-out', () => {
    expect(calls.map((call) => call.file)).toContain('src/components/providers/auth-provider.tsx');
  });

  it('every Supabase sign-out in the app is local to this device', () => {
    for (const call of calls) expect(call.args.replace(/\s+/g, ''), call.file).toBe("{scope:'local'}");
  });
});
