import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.argv[2] ?? 'dist');
const PORT = Number(process.env.LHCI_PORT ?? 4177);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.xml', '.txt']);

const gzipCache = new Map();

function getGzipped(filePath) {
  let cached = gzipCache.get(filePath);
  if (!cached) {
    cached = zlib.gzipSync(fs.readFileSync(filePath), { level: 6 });
    gzipCache.set(filePath, cached);
  }
  return cached;
}

const server = http.createServer((req, res) => {
  const rawPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.resolve(DIST_DIR, rawPath.replace(/^\/+/, ''));

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end();
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': rawPath.startsWith('/_next/static/')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=0, must-revalidate',
  };

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(acceptEncoding)) {
    const body = getGzipped(filePath);
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = String(body.length);
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(200, headers);
    res.end(body);
    return;
  }

  const body = fs.readFileSync(filePath);
  headers['Content-Length'] = String(body.length);
  res.writeHead(200, headers);
  res.end(body);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Listening on http://127.0.0.1:${PORT}`);
});
