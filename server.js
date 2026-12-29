// Yalnızca bilgisayarında denemek için dosya sunucusu. Sitede gerekmez:
// index.html, style.css ve app.js dosyalarını yüklemek yeterli.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 4870;
const FILES = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/doodle.svg': ['doodle.svg', 'image/svg+xml'],
};

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (!Object.hasOwn(FILES, pathname)) return res.writeHead(404).end('Bulunamadi');
  const [file, type] = FILES[pathname];
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(path.join(__dirname, file)));
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} dolu: uygulama zaten acik olabilir.` : e);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => console.log(`RepoBul hazir: http://localhost:${PORT}`));
