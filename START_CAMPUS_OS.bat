@echo off
setlocal enabledelayedexpansion

:: ========================================================
:: SRM CAMPUS OS - ONE-CLICK PRODUCTION LAUNCHER
:: ========================================================
title SRM Campus OS - Launcher
set "ROOT=%~dp0"

echo ========================================
echo       SRM CAMPUS OS
echo       ONE-CLICK LAUNCHER
echo ========================================
echo.

:: --------------------------------------------------------
:: [1/4] Preparing application & environment checks
:: --------------------------------------------------------
echo [1/4] Preparing application...

:: Check Node.js
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not installed or not found in system PATH.
    echo Please install Node.js v18 or higher from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Check npm
where npm >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] npm is not found in system PATH.
    echo Please ensure npm is installed and accessible.
    echo.
    pause
    exit /b 1
)

:: Verify directories
if not exist "%ROOT%backend\package.json" (
    echo [ERROR] Backend package.json not found in:
    echo   "%ROOT%backend"
    echo.
    pause
    exit /b 1
)

if not exist "%ROOT%frontend\package.json" (
    echo [ERROR] Frontend package.json not found in:
    echo   "%ROOT%frontend"
    echo.
    pause
    exit /b 1
)

:: Verify dependencies (node_modules)
if not exist "%ROOT%backend\node_modules" (
    echo [ERROR] Dependencies appear to be missing in backend.
    echo Please run 'npm install' in the backend directory first.
    echo.
    pause
    exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
    echo [ERROR] Dependencies appear to be missing in frontend.
    echo Please run 'npm install' in the frontend directory first.
    echo.
    pause
    exit /b 1
)

:: Verify or copy .env files
if not exist "%ROOT%backend\.env" (
    if exist "%ROOT%backend\.env.example" (
        echo   [INFO] Creating backend .env from .env.example...
        copy "%ROOT%backend\.env.example" "%ROOT%backend\.env" >nul
    ) else (
        echo [WARNING] Missing backend .env file.
    )
)

if not exist "%ROOT%frontend\.env" (
    if exist "%ROOT%frontend\.env.example" (
        echo   [INFO] Creating frontend .env from .env.example...
        copy "%ROOT%frontend\.env.example" "%ROOT%frontend\.env" >nul
    )
)

echo   Environment and dependencies verified.
echo.

:: --------------------------------------------------------
:: [2/4] Starting Backend
:: --------------------------------------------------------
echo [2/4] Starting backend...

netstat -ano | findstr :5000 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo   [NOTICE] Backend is already running on port 5000.
) else (
    echo   Launching backend server on port 5000...
    pushd "%ROOT%backend"
    start "SRM Campus OS - Backend" cmd /k "npm run dev"
    popd
)
echo.

:: --------------------------------------------------------
:: [3/4] Starting Frontend
:: --------------------------------------------------------
echo [3/4] Starting frontend...

netstat -ano | findstr :5173 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo   [NOTICE] Frontend is already running on port 5173.
) else (
    echo   Launching frontend Vite server on port 5173...
    pushd "%ROOT%frontend"
    start "SRM Campus OS - Frontend" cmd /k "npm run dev"
    popd
)
echo.

:: --------------------------------------------------------
:: [4/4] Readiness Check & Opening Browser
:: --------------------------------------------------------
echo [4/4] Opening browser...
echo.
echo   Waiting for services to become ready...

set /a ATTEMPTS=0
:WAIT_LOOP
set /a ATTEMPTS+=1
ping -n 2 127.0.0.1 >nul

where curl >nul 2>&1
if !ERRORLEVEL! equ 0 (
    curl -s -f http://localhost:5000/api/health >nul 2>&1
    set "B_READY=!ERRORLEVEL!"
    curl -s -f http://localhost:5173 >nul 2>&1
    set "F_READY=!ERRORLEVEL!"
    if !B_READY! equ 0 (
        if !F_READY! equ 0 goto SERVICES_READY
    )
) else (
    if !ATTEMPTS! geq 4 goto SERVICES_READY
)

if !ATTEMPTS! geq 25 (
    echo   [WARNING] Readiness check reached timeout. Launching browser anyway...
    goto SERVICES_READY
)
goto WAIT_LOOP

:SERVICES_READY
echo.
echo ========================================
echo   Backend:  http://localhost:5000
echo   Frontend: http://localhost:5173
echo ========================================
echo.
echo SRM Campus OS is running!
echo Opening http://localhost:5173 in default browser...

start "" "http://localhost:5173"

echo.
echo Dedicated console windows are running for Backend and Frontend.
echo To shut down both services, run STOP_CAMPUS_OS.bat or close their windows.
echo.
echo Launcher will close in 5 seconds...
ping -n 6 127.0.0.1 >nul
exit /b 0
