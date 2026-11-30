// Надёжная загрузка .env (Windows: BOM, CRLF, кавычки, пробелы)
const fs = require('fs'), path = require('path');
module.exports = function loadEnv(file = path.join(__dirname, '..', '.env')) {
  let t; try { t = fs.readFileSync(file, 'utf8'); } catch (_) { return false; }
  t.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => {
    const m = l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if (!m || l.trim().startsWith('#')) return;
    let v = m[2].replace(/^(["'])(.*)\1$/, '$2').trim(); if (!(m[1] in process.env) || !process.env[m[1]]) process.env[m[1]] = v;
  });
  return true;
};
