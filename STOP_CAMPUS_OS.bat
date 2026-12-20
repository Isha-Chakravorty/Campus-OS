@echo off
setlocal enabledelayedexpansion

:: ========================================================
:: SRM CAMPUS OS - CLEAN SHUTDOWN UTILITY
:: ========================================================
title SRM Campus OS - Shutdown
set "ROOT=%~dp0"

echo ========================================
echo       SRM CAMPUS OS
echo       SHUTDOWN UTILITY
echo ========================================
echo.

set "STOPPED=0"

echo [1/3] Closing dedicated Campus OS console windows...
taskkill /F /T /FI "WINDOWTITLE eq SRM Campus OS - Backend*" >nul 2>&1
taskkill /F /T /FI "WINDOWTITLE eq SRM Campus OS - Frontend*" >nul 2>&1

echo [2/3] Checking and stopping Backend (Port 5000)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do (
    if not "%%a"=="0" (
        echo   Terminating process PID %%a on port 5000...
        taskkill /F /T /PID %%a >nul 2>&1
        set /a STOPPED+=1
    )
)

echo [3/3] Checking and stopping Frontend (Port 5173)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    if not "%%a"=="0" (
        echo   Terminating process PID %%a on port 5173...
        taskkill /F /T /PID %%a >nul 2>&1
        set /a STOPPED+=1
    )
)

echo.
echo [SUCCESS] SRM Campus OS shutdown sequence completed.
echo.
echo Window closing in 3 seconds...
ping -n 4 127.0.0.1 >nul
exit /b 0
