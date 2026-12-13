const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { prepare, dashboard } = require('./metrics');
const data = prepare(require('./data/service-usage.json'));
const assets = {
  '/': ['index.html', 'text/html'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css']
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  function send(status, type, content) {
    res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' });
    res.end(content);
  }
  if (url.pathname === '/api/usage') {
    const service = url.searchParams.get('service') || '';
    if (service && !data.services.includes(service)) {
      return send(400, 'application/json', JSON.stringify({ error: 'Unknown service' }));
    }
    return send(200, 'application/json', JSON.stringify(dashboard(data, service)));
  }
  if (!Object.hasOwn(assets, url.pathname)) return send(404, 'text/plain', 'Not found');
  const [file, type] = assets[url.pathname];
  fs.readFile(path.join(__dirname, 'public', file), (err, body) =>
    err ? send(500, 'text/plain', 'Unable to load page') : send(200, type, body));
});

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  server.on('listening', () => console.log('Open http://localhost:' + server.address().port));
  if (!process.env.PORT) {
    server.once('error', err => {
      if (err.code !== 'EADDRINUSE') throw err;
      console.warn('Port 3000 is busy. Trying 3001.');
      server.listen(3001);
    });
  }
  server.listen(port);
}
module.exports = server;
