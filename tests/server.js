// Server statis kecil untuk menguji site-live/ secara lokal.
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..', 'site-live');
// Halaman /harga dibuat oleh Worker yang sama dengan Cloudflare; Sheet diganti fixture lewat start({ sheet }).
const DARI_WORKER = /^\/(harga(\/.*)?|sitemap-harga\.xml)$/;
async function buatWorker(sheet) {
  const { buatPenangan } = await import('../worker/harga.mjs');
  const w = buatPenangan({ indexHtml: fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), ambil: sheet });
  const ASSETS = { fetch: async () => new Response(fs.readFileSync(path.join(ROOT, '404.html')), { status: 404, headers: { 'Content-Type': TYPES['.html'] } }) };
  return (request) => w.fetch(request, { ASSETS });
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
async function start(port = 0, { sheet } = {}) {
  const worker = await buatWorker(sheet);
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://x');
      if (DARI_WORKER.test(u.pathname)) {
        const r = await worker(new Request('http://' + req.headers.host + req.url, { method: req.method }));
        res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
      }
      let p = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
      if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
      // Seperti Cloudflare assets (html_handling bawaan): /privacy dilayani dari privacy.html.
      if (!fs.existsSync(p) && fs.existsSync(p + '.html')) p += '.html';
      if (!fs.existsSync(p)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(p).pipe(res);
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}
module.exports = { start, buatWorker };
