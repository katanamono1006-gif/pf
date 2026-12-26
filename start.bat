@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 기존 4500 포트 서버가 있으면 정리합니다...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 4500 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
timeout /t 1 /nobreak >nul
node server.js
pause
