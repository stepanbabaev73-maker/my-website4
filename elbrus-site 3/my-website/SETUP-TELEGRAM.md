# Подключение отправки заявок в Telegram

GitHub Pages — только статические файлы, Node.js-сервер там запустить нельзя. Поэтому заявки принимает
маленький бесплатный сервис Cloudflare Worker. Схема:

сайт (GitHub Pages) → POST → Cloudflare Worker (токен в секретах) → Telegram

В HTML/JS и в репозитории токена нет. Адрес Worker — публичный, это нормально.

## Шаг 1. Бот и Chat ID
1. Telegram → @BotFather → `/newbot` (или `/revoke` для существующего) → скопируйте токен.
2. Откройте своего бота и нажмите **Start** (иначе он не сможет писать вам).
3. Chat ID — ваш числовой id (узнать можно у @userinfobot).

## Шаг 2. Аккаунт Cloudflare
Зарегистрируйтесь на https://dash.cloudflare.com (бесплатно, карта не нужна).

## Шаг 3. Публикация Worker (на вашем компьютере, нужен Node.js 18+)
1. Откройте `wrangler.toml` и замените `USERNAME` в `ALLOWED_ORIGIN` на ваш логин GitHub
   (например `https://ivan.github.io` — без `/my-website/`, без слеша на конце).
2. В папке проекта выполните:
   ```
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_CHAT_ID
   ```
   На запросы секретов вставьте токен и Chat ID.
3. После `deploy` в консоли появится адрес вида `https://elbrus-telegram.<ваш-поддомен>.workers.dev` — скопируйте его.

## Шаг 4. Передайте адрес сайту
GitHub → репозиторий → **Settings → Secrets and variables → Actions → вкладка Variables → New repository variable**:
- Name: `TELEGRAM_API_URL`
- Value: адрес Worker из шага 3 (целиком, с https://)

Затем **Actions → Deploy site to GitHub Pages → Run workflow**. Через минуту форма на сайте заработает.

## Проверка
Отправьте заявку с сайта — сообщение придёт в Telegram. Если нет:
- Ошибка «Forbidden origin» — `ALLOWED_ORIGIN` не совпадает с адресом сайта; поправьте и снова `npx wrangler deploy`.
- «Сервер не настроен» — не заданы секреты (шаг 3.2).
- Бот молчит — не нажат Start или неверный Chat ID. Для диагностики временно поставьте `SHOW_ERRORS = "true"`
  в `wrangler.toml` и выполните `npx wrangler deploy` (потом верните `"false"`).
- Токен менялся — повторите `npx wrangler secret put TELEGRAM_BOT_TOKEN`.

## Защита
Токен только в секретах Worker; CORS и проверка Origin (принимает только ваш домен), honeypot, минимальное
время заполнения, лимит 3 заявки за 10 минут с IP, экранирование HTML, ограничение размера запроса.
Лимит по IP хранится в памяти Worker и может сбрасываться — для небольшой студии этого достаточно.
