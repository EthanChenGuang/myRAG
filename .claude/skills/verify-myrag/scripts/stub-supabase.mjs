#!/usr/bin/env node
// Verification scaffolding: a fake Supabase endpoint so the local build boots with no real project and no data.
// Every REST read answers an empty list, auth answers "no session", writes answer 201 with an empty body.
import http from 'node:http';
const port = Number(process.env.STUB_SUPABASE_PORT || 54399);
const log = [];
http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    log.push(`${req.method} ${req.url}`);
    const cors = {
      'access-control-allow-origin': req.headers.origin || '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'access-control-allow-credentials': 'true',
      'content-type': 'application/json',
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    if (req.url === '/__stub/log') { res.writeHead(200, cors); return res.end(JSON.stringify(log)); }
    if (req.url.startsWith('/auth/v1/user')) { res.writeHead(401, cors); return res.end(JSON.stringify({ msg: 'no session' })); }
    if (req.url.startsWith('/auth/v1/token')) { res.writeHead(400, cors); return res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' })); }
    if (req.url.startsWith('/auth/v1/')) { res.writeHead(200, cors); return res.end('{}'); }
    if (req.url.startsWith('/rest/v1/rpc/')) { res.writeHead(200, cors); return res.end('null'); }
    if (req.url.startsWith('/rest/v1/')) {
      const single = (req.headers.accept || '').includes('vnd.pgrst.object');
      if (req.method === 'GET') { res.writeHead(single ? 406 : 200, cors); return res.end(single ? JSON.stringify({ code: 'PGRST116', message: 'no rows' }) : '[]'); }
      res.writeHead(201, cors); return res.end('[]');
    }
    if (req.url.startsWith('/storage/v1/')) { res.writeHead(200, cors); return res.end('[]'); }
    res.writeHead(404, cors); res.end('{}');
  });
}).listen(port, '127.0.0.1', () => console.log(`[stub-supabase] ready on ${port}`));
