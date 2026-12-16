// Plan 11-11 (R6-4, owner relay 2026-12-16): adds x-vercel-protection-bypass to requests for the vehicle's host only.
// The value is read at start from the private file P11_BYPASS_FILE (mode 600); it is never printed or written.
const fs = require('node:fs');
const file = process.env.P11_BYPASS_FILE;
const host = process.env.P11_VEHICLE_HOST;
if (file && host && typeof globalThis.fetch === 'function') {
  const value = fs.readFileSync(file, 'utf8').trim();
  const original = globalThis.fetch;
  globalThis.fetch = (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url ?? String(input));
    if (url.host !== host) return original(input, init);
    const headers = new Headers(init.headers || (typeof input === 'object' && input.headers) || {});
    headers.set('x-vercel-protection-bypass', value);
    return original(input, { ...init, headers });
  };
}
