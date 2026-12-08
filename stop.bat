@echo off
chcp 65001 >nul
title Media Center - Stop

echo ========================================
echo   关闭后端服务
echo ========================================
echo.

:: 通过窗口标题关闭后端
echo 正在关闭后端...
for /f "tokens=2 delims=," %%a in ('tasklist /fi "WINDOWTITLE eq MediaCenter-Backend" /nh /fo csv 2^>nul') do (
  taskkill /f /pid %%a >nul 2>&1 && echo   ✓ 已关闭后端进程 (PID: %%a)
)

:: 也尝试通过端口查找
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3456 " ^| findstr LISTEN') do (
  taskkill /f /pid %%a >nul 2>&1 && echo   ✓ 已关闭端口 3456 进程 (PID: %%a)
)

:: 关闭前端开发服务器（如果有）
for /f "tokens=2 delims=," %%a in ('tasklist /fi "WINDOWTITLE eq MediaCenter-Frontend" /nh /fo csv 2^>nul') do (
  taskkill /f /pid %%a >nul 2>&1 && echo   ✓ 已关闭前端进程 (PID: %%a)
)

echo.
echo ✅ 服务已关闭
timeout /t 2 /nobreak >nul
