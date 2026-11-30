// Cloudflare Worker: безопасный приёмник заявок для сайта на GitHub Pages.
// Использует ту же логику, что и lib/send.js (валидация, антиспам, отправка в Telegram).
// Токен и Chat ID берутся из секретов Worker и в браузер не попадают.
import { handle } from '../lib/send.js';

function cors(env, origin) {
  const allowed = String(env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = origin && allowed.includes(origin);
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? origin : (allowed[0] || 'null'),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
      'Cache-Control': 'no-store'
    }
  };
}
const json = (code, obj, headers) => new Response(JSON.stringify(obj), { status: code, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const c = cors(env, origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
    if (request.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' }, c.headers);
    if (!c.ok) return json(403, { ok: false, error: 'Forbidden origin' }, c.headers);
    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > 20000) return json(413, { ok: false, error: 'Too large' }, c.headers);
    let body = null;
    try { body = JSON.parse(await request.text()); } catch (_) {}
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const e = { TELEGRAM_BOT_TOKEN: env.TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID: env.TELEGRAM_CHAT_ID, TZ_NAME: env.TZ_NAME, SHOW_ERRORS: env.SHOW_ERRORS };
    const [code, out] = await handle(body, ip, e);
    return json(code, out, c.headers);
  }
};
