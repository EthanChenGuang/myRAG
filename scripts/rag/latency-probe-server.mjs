import http from 'node:http';

export function createProbeServer() {
  return http.createServer((req, res) => {
    res.writeHead(500);
    res.end();
  });
}
