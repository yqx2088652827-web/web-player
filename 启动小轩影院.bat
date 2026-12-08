@echo off
chcp 65001 >nul
title 小轩影院 - 服务管理器

:MENU
cls
echo ================================================
echo          🎬  小轩影院 - 服务管理器
echo ================================================
echo.
call :GetStatus
echo    服务状态: %STATUS_TEXT%
echo.
echo    1. ▶ 启动服务
echo    2. 🔄 重启服务
echo    3. ⏹ 关闭服务
echo    4. 🌐 打开浏览器
echo    5. ❌ 退出
echo.
set /p choice="请输入选项 (1-5): "

if "%choice%"=="1" goto START
if "%choice%"=="2" goto RESTART
if "%choice%"=="3" goto STOP
if "%choice%"=="4" goto OPEN
if "%choice%"=="5" goto EXIT
goto MENU

:START
cls
echo 正在启动服务...
cd /d "%~dp0server"
if "%STATUS%"=="RUNNING" (
    echo 服务已在运行中！
    timeout /t 2 /nobreak >nul
    goto MENU
)
start "小轩影院-后端" /MIN cmd /c "node src/index.js && pause"
timeout /t 3 /nobreak >nul
echo ✅ 服务已启动！
call :CheckStatus
if "%STATUS%"=="RUNNING" echo ✅ 服务运行正常
timeout /t 2 /nobreak >nul
goto MENU

:RESTART
cls
echo 正在重启服务...
call :StopService
timeout /t 2 /nobreak >nul
cd /d "%~dp0server"
start "小轩影院-后端" /MIN cmd /c "node src/index.js && pause"
timeout /t 3 /nobreak >nul
echo ✅ 服务已重启！
timeout /t 2 /nobreak >nul
goto MENU

:STOP
cls
call :StopService
timeout /t 2 /nobreak >nul
goto MENU

:OPEN
start http://localhost:3456
goto MENU

:EXIT
exit /b 0

:GetStatus
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3456 " ^| findstr LISTEN') do set "PID=%%a"
if defined PID (
    set STATUS=RUNNING
    set STATUS_TEXT=● 运行中 (PID: %PID%)
) else (
    set STATUS=STOPPED
    set STATUS_TEXT=● 已停止
)
exit /b 0

:CheckStatus
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3456 " ^| findstr LISTEN') do set "PID=%%a"
if defined PID (set STATUS=RUNNING) else (set STATUS=STOPPED)
exit /b 0

:StopService
echo 正在关闭服务...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3456 " ^| findstr LISTEN') do (
    taskkill /f /pid %%a >nul 2>&1 && echo ✅ 服务已关闭
)
:: Also close the Node window
for /f "tokens=2 delims=," %%a in ('tasklist /fi "WINDOWTITLE eq 小轩影院-后端" /nh /fo csv 2^>nul') do (
    taskkill /f /pid %%a >nul 2>&1
)
exit /b 0
