/*
  Tiny static server so you can open Bahasa Trainer on your phone
  while you keep editing index.html on the laptop.

      node serve.js          (port 8080)
      node serve.js 3000     (any other port)

  No dependencies, nothing installed, nothing uploaded anywhere.
  Ctrl+C stops it.
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = __dirname;
const PORT = Number(process.argv[2]) || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

http.createServer(function (req, res) {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/') rel = '/index.html';
  const file = path.resolve(ROOT, '.' + path.normalize(rel));

  // never serve anything outside this folder
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'content-type': 'text/plain' });
    return res.end('Forbidden');
  }
  fs.readFile(file, function (err, buf) {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      return res.end('Not found: ' + rel);
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      // never cache, so a refresh on the phone always shows your latest edit
      'cache-control': 'no-store, must-revalidate',
    });
    res.end(buf);
  });
}).listen(PORT, function () {
  const line = '  ' + '-'.repeat(58);
  console.log('\n  Bahasa Trainer  -  serving ' + ROOT);
  console.log(line);
  console.log('  on this laptop :  http://localhost:' + PORT);
  const nets = os.networkInterfaces();
  let found = false;
  Object.keys(nets).forEach(function (name) {
    (nets[name] || []).forEach(function (a) {
      if (a.family === 'IPv4' && !a.internal) {
        found = true;
        console.log('  on your phone  :  http://' + a.address + ':' + PORT + '   (' + name + ')');
      }
    });
  });
  if (!found) console.log('  (no network address found - are you connected to Wi-Fi?)');
  console.log(line);
  console.log('  Phone and laptop must be on the same Wi-Fi.');
  console.log('  Edit index.html, then just refresh the phone. No restart needed.');
  console.log('  Ctrl+C to stop.\n');
});
