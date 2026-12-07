// Azure Container Apps server: GET /health; GET /run behind x-probe-secret (32+ chars). Timings only.
const { runAll, secretOk, http } = require('./probe-core.cjs');

http.createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const path = new URL(req.url || '/', 'http://x').pathname;
  if (path === '/health') return send(200, { ok: true });
  if (path !== '/run') return send(404, { error: 'not_found' });
  if (!secretOk(req.headers['x-probe-secret'])) return send(401, { error: 'unauthorized' });
  try { return send(200, { region: process.env.PROBE_REGION_LABEL || 'northeurope', ...(await runAll()) }); } catch { return send(500, { error: 'probe_failed' }); }
}).listen(Number(process.env.PORT || 8080));
