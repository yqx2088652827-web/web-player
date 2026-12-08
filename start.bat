@echo off
chcp 65001 >nul
title Media Center

echo ========================================
echo   个人媒体中心 - 启动前后端
echo ========================================
echo.

:: 启动后端
echo [1/2] 启动后端服务...
cd /d "%~dp0server"
start "MediaCenter-Backend" cmd /c "node src/index.js && pause"

:: 等待后端启动
timeout /t 3 /nobreak >nul

:: 启动前端开发服务器（可选，如果不需要可注释掉）
:: echo [2/2] 启动前端开发服务器...
:: cd /d "%~dp0client"
:: start "MediaCenter-Frontend" cmd /c "npm run dev && pause"

:: 打开浏览器
echo [2/2] 打开浏览器...
start http://localhost:3456

echo.
echo ✅ 后端已启动: http://localhost:3456
echo.
echo 关闭方法：运行 stop.bat 或直接关闭后端窗口
echo.
pause
