@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Проверка связи с Telegram...
node server/check.js
echo.
start "" http://localhost:3000
npm start
pause
