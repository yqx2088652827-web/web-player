@echo off
chcp 65001 >nul
title 编译exe

echo ========================================
echo   小轩影院 - 编译 EXE 管理器
echo ========================================
echo.
echo 正在安装 ps2exe（PowerShell 转 EXE 工具）...
echo.

:: 安装 ps2exe
powershell -NoProfile -ExecutionPolicy Bypass -Command "& { Install-Module -Name ps2exe -Force -Scope CurrentUser -ErrorAction SilentlyContinue; if ($?) { Write-Host '✅ ps2exe 安装成功' -ForegroundColor Green } else { Write-Host '⚠️ 安装失败，尝试备用方法...' -ForegroundColor Yellow } }" 2>&1

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo 尝试直接下载 ps2exe 脚本...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "
        $url = 'https://raw.githubusercontent.com/MScholtes/PS2EXE/master/ps2exe.ps1';
        $out = '$env:TEMP\ps2exe.ps1';
        try { Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing; Write-Host '✅ 下载成功' -ForegroundColor Green } catch { Write-Host '❌ 下载失败: ' $_; exit 1 }
    "
    if %ERRORLEVEL% NEQ 0 (
        echo.
        echo 下载失败，请手动安装：
        echo   Install-Module -Name ps2exe -Force
        echo.
        pause
        exit /b 1
    )
)

echo.
echo 正在编译 EXE...
echo.

:: 编译
powershell -NoProfile -ExecutionPolicy Bypass -Command "
    $script = Join-Path (Split-Path '%~dp0' -Resolve) '小轩影院管理器.ps1';
    $output = Join-Path (Split-Path '%~dp0' -Resolve) '小轩影院管理器.exe';
    if (Get-Module -Name ps2exe -ListAvailable) {
        Invoke-ps2exe -InputFile $script -OutputFile $output -NoConsole -IconFile '' -Title '小轩影院管理器' -Description '小轩影院服务管理器' -Company '小轩影院' -Product '小轩影院管理器';
        if (Test-Path $output) { Write-Host '✅ 编译成功!' -ForegroundColor Green } else { Write-Host '❌ 编译失败' -ForegroundColor Red }
    } else {
        & '$env:TEMP\ps2exe.ps1' -InputFile $script -OutputFile $output;
        if (Test-Path $output) { Write-Host '✅ 编译成功!' -ForegroundColor Green } else { Write-Host '❌ 编译失败' -ForegroundColor Red }
    }
"

echo.
if exist "小轩影院管理器.exe" (
    echo ✅ EXE 已生成: 小轩影院管理器.exe
    echo 可以直接双击运行，无需安装任何依赖。
) else (
    echo ⚠ 编译失败，可直接运行「小轩影院管理器.ps1」
)
echo.
pause
