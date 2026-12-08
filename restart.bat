@echo off
chcp 65001 >nul
title Media Center - Restart

echo ========================================
echo   重启后端服务
echo ========================================
echo.

:: 查找并关闭旧的后端进程
echo [1/2] 关闭旧后端...
for /f "tokens=2 delims=," %%a in ('tasklist /fi "WINDOWTITLE eq MediaCenter-Backend" /nh /fo csv 2^>nul') do (
  taskkill /f /pid %%a >nul 2>&1
)

:: 也尝试通过端口查找
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3456 " ^| findstr LISTEN') do (
  taskkill /f /pid %%a >nul 2>&1
)

timeout /t 2 /nobreak >nul

:: 启动新后端
echo [2/2] 启动新后端...
cd /d "%~dp0server"
start "MediaCenter-Backend" cmd /c "node src/index.js && pause"

timeout /t 3 /nobreak >nul

echo.
echo ✅ 后端已重启: http://localhost:3456
echo.
pause
