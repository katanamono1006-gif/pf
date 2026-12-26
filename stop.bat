@echo off
chcp 65001 >nul
echo 4500 포트에서 실행 중인 agy 리모컨 서버를 종료합니다...
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 4500 -State Listen -ErrorAction SilentlyContinue; if ($c) { $c | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force; Write-Host ('종료됨 (PID ' + $_.OwningProcess + ')') } } else { Write-Host '실행 중인 서버가 없습니다.' }"
pause
