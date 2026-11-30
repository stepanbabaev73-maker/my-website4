// Самостоятельный сервер (VPS / Render / Railway): раздаёт сайт и принимает POST /api/telegram
const path = require('path'), http = require('http'), fs = require('fs');
require('../lib/env')();
const { handle, tg } = require('../lib/send');
const PUB = path.join(__dirname, '..', 'public'), PORT = process.env.PORT || 3000;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/api/telegram') {
    if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 20000) req.destroy(); });
    req.on('end', async () => {
      let body; try { body = JSON.parse(raw); } catch (_) { body = null; }
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
      const [code, out] = await handle(body, ip);
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(out));
    });
    return;
  }
  if (req.url.split('?')[0] === '/api/health') { tg('getMe', {}).then(r => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ telegram: r.ok ? 'ok, бот @' + r.result.username : r.reason, chat_id_set: !!process.env.TELEGRAM_CHAT_ID })); }); return; }
  let p = path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[\/\\])+/, '');
  if (p.endsWith(path.sep) || p === '.') p = 'index.html';
  const f = path.join(PUB, p);
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end('Not found'); } res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(PORT, () => { if (typeof fetch !== 'function') console.log('ОШИБКА: нужен Node.js 18+, у вас ' + process.version); console.log('Сайт: http://localhost:' + PORT); const t = process.env.TELEGRAM_BOT_TOKEN; if (!t || t.startsWith('сюда')) console.log('ВНИМАНИЕ: впишите токен бота в файл .env — иначе заявки не уйдут.'); });
