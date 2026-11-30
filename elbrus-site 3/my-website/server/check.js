// npm run check — проверяет токен, Chat ID и связь с Telegram, шлёт тестовое сообщение
require('../lib/env')(); const { tg } = require('../lib/send');
(async () => {
  console.log('Node', process.version, '| токен:', process.env.TELEGRAM_BOT_TOKEN ? 'задан' : 'НЕ ЗАДАН', '| chat_id:', process.env.TELEGRAM_CHAT_ID || 'НЕ ЗАДАН');
  const me = await tg('getMe'); if (!me.ok) { console.log('✖ getMe:', me.reason); process.exit(1); }
  console.log('✔ Токен верный, бот @' + me.result.username);
  const m = await tg('sendMessage', { chat_id: process.env.TELEGRAM_CHAT_ID, text: '✅ Проверка связи: сайт «Эльбрус» подключён к боту' });
  if (!m.ok) { console.log('✖ sendMessage:', m.reason); process.exit(1); }
  console.log('✔ Тестовое сообщение отправлено — проверьте Telegram'); 
})();
