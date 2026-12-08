@echo off
chcp 65001 >nul
title 小轩影院 - 服务管理器

if "%1"=="--install" goto :install
if "%1"=="--run" goto :run

:: Check if already installed
if exist "%USERPROFILE%\AppData\Local\Temp\MediaCenterService\manager.ps1" goto :run

:install
echo 正在初始化服务管理器...
if not exist "%USERPROFILE%\AppData\Local\Temp\MediaCenterService" mkdir "%USERPROFILE%\AppData\Local\Temp\MediaCenterService"

:: Write manager.ps1
set "PS_FILE=%USERPROFILE%\AppData\Local\Temp\MediaCenterService\manager.ps1"
if not exist "%PS_FILE%" (
    powershell -Command ^
        "$wc = New-Object System.Net.WebClient;" ^
        "$wc.Headers.Add('User-Agent', 'request');" ^
        "try { $data = $wc.DownloadString('https://raw.githubusercontent.com/PowerShell/ps2exe/master/ps2exe.ps1'); $data | Out-File -FilePath '%TEMP%\ps2exe.ps1' -Encoding UTF8; Write-Host 'ps2exe downloaded'; } catch { Write-Host 'ps2exe not available, will use ps1 directly'; }" 2>nul
    goto :run_ps1
)

:run_ps1
echo 启动管理界面...
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_FILE%"
exit /b 0

:run
powershell -NoProfile -ExecutionPolicy Bypass -File "%USERPROFILE%\AppData\Local\Temp\MediaCenterService\manager.ps1"
exit /b 0
