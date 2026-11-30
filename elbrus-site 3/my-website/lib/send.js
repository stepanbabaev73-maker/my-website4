// Общая логика: валидация, защита от спама, отправка в Telegram.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hits = new Map(); // ip -> [timestamps]; для serverless работает в пределах «тёплого» инстанса

function rateLimited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, list = (hits.get(ip) || []).filter(t => now - t < win);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 3 || (list.length > 1 && now - list[list.length - 2] < 30000);
}

function validate(b) {
  const o = {
    name: String(b.name || '').trim().slice(0, 80),
    phone: String(b.phone || '').trim().slice(0, 24),
    email: String(b.email || '').trim().slice(0, 120),
    message: String(b.message || '').trim().slice(0, 1500),
    page: String(b.page || '').slice(0, 200)
  };
  if (o.name.length < 2) return { error: 'Укажите имя' };
  if (o.phone.replace(/\D/g, '').length !== 11) return { error: 'Укажите телефон' };
  if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) return { error: 'Неверный email' };
  return { data: o };
}

async function handle(body, ip, env = process.env) {
  const token = env.TELEGRAM_BOT_TOKEN, chat = env.TELEGRAM_CHAT_ID;
  if (!token || !chat || /^сюда/.test(token)) return [500, { ok: false, error: showErr(env) ? 'На сервере не задан токен или Chat ID: проверьте файл .env и перезапустите сервер' : 'Сервер не настроен' }];
  if (!body || typeof body !== 'object') return [400, { ok: false, error: 'Bad request' }];
  if (body.website) return [200, { ok: true }];                 // honeypot: бот получает «успех», но ничего не уходит
  if (Number(body.elapsed) < 2500) return [429, { ok: false, error: 'Слишком быстро' }];
  const v = validate(body);
  if (v.error) return [400, { ok: false, error: v.error }];
  if (rateLimited(ip)) return [429, { ok: false, error: 'Слишком много заявок' }];
  const d = v.data;
  const when = new Date().toLocaleString('ru-RU', { timeZone: env.TZ_NAME || 'Europe/Moscow', dateStyle: 'long', timeStyle: 'medium' });
  const text = [
    '🏛 <b>Новая заявка · ЭЛЬБРУС</b>', '',
    `👤 <b>Имя:</b> ${esc(d.name)}`,
    `📞 <b>Телефон:</b> ${esc(d.phone)}`,
    `✉️ <b>Email:</b> ${d.email ? esc(d.email) : '—'}`,
    `📝 <b>Задача:</b>\n${d.message ? esc(d.message) : '—'}`, '',
    `🕒 ${esc(when)}`,
    d.page ? `🔗 ${esc(d.page)}` : ''
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  const r = await tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }, env);
  if (!r.ok) return [502, { ok: false, error: showErr(env) ? r.reason : 'Не удалось доставить заявку' }];
  return [200, { ok: true }];
}
const showErr = env => String(env.SHOW_ERRORS || 'true') !== 'false';

// Запрос к Telegram API. Возвращает {ok} или {ok:false, reason} с понятной причиной (токен в причину не попадает).
async function tg(method, payload, env = process.env) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim(), base = env.TELEGRAM_API_BASE || 'https://api.telegram.org';
  if (typeof fetch !== 'function') return { ok: false, reason: 'Нужен Node.js 18 или новее (сейчас ' + process.version + ')' };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(`${base}/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}), signal: ctl.signal });
    const j = await r.json().catch(() => ({})); if (r.ok && j.ok) return { ok: true, result: j.result };
    const d = String(j.description || r.status), code = j.error_code || r.status; console.error('Telegram API', method, code, d);
    let reason = 'Telegram вернул ошибку: ' + d;
    if (code === 401 || code === 404) reason = 'Неверный токен бота. Проверьте TELEGRAM_BOT_TOKEN в файле .env';
    else if (code === 403) reason = 'Бот не может написать вам. Откройте своего бота в Telegram и нажмите Start';
    else if (code === 400 && /chat not found/i.test(d)) reason = 'Чат не найден. Откройте бота в Telegram, нажмите Start и проверьте TELEGRAM_CHAT_ID';
    else if (code === 429) reason = 'Telegram просит подождать, повторите позже';
    return { ok: false, code, reason };
  } catch (e) {
    const why = e.name === 'AbortError' ? 'таймаут 12 с' : (e.cause && e.cause.code) || e.message; console.error('Telegram network error:', why);
    return { ok: false, reason: 'Сервер не может связаться с Telegram (' + why + '). Возможна блокировка api.telegram.org: включите VPN на компьютере с сервером или укажите прокси в TELEGRAM_API_BASE' };
  } finally { clearTimeout(to); }
}
module.exports = { handle, tg };
