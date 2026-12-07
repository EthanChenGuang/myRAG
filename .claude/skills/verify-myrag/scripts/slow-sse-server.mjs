// Local slow SSE server for the D1 repro: request 1 streams a short answer fast, later requests stream 80 deltas, 100 ms apart.
import http from 'node:http';
let n = 0;
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }); return res.end(); }
  n += 1; const long = n > 1 || process.env.ALL_LONG === '1';
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-vercel-ai-ui-message-stream': 'v1', 'access-control-allow-origin': '*' });
  const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
  send({ type: 'start', messageId: `m${n}` }); send({ type: 'start-step' }); send({ type: 'text-start', id: 't1' });
  const parts = long ? Array.from({ length: 80 }, (_, i) => `Paragraph ${i + 1} text. `) : ['First answer complete.'];
  let i = 0;
  const tick = () => {
    if (res.destroyed) return;
    if (i < parts.length) { send({ type: 'text-delta', id: 't1', delta: parts[i++] }); setTimeout(tick, long ? 100 : 5); return; }
    send({ type: 'text-end', id: 't1' }); send({ type: 'finish-step' }); send({ type: 'finish' }); res.write('data: [DONE]\n\n'); res.end();
  };
  tick();
  req.on('close', () => console.log(`request ${n} closed by client at part ${i}/${parts.length}`));
}).listen(5555, '127.0.0.1', () => console.log('sse on 5555'));
