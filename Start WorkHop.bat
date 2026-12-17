@echo off
setlocal
title WorkHop

REM ===========================================================================
REM  WorkHop — double-click to run.
REM
REM  1. Opens a terminal and starts the dev server (http://localhost:3000).
REM  2. Installs dependencies automatically the first time.
REM  3. Opens your browser once the server is up.
REM
REM  To stop the server: close this window, or press Ctrl+C inside it.
REM ===========================================================================

REM Always run from the folder this file lives in.
cd /d "%~dp0"

REM --- Sanity checks --------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed - or not on PATH.
  echo   Download it from https://nodejs.org and re-run this file.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo   npm is not installed - or not on PATH.
  echo   Reinstall Node.js from https://nodejs.org and re-run this file.
  echo.
  pause
  exit /b 1
)

REM --- First run: install dependencies -------------------------------------
if not exist node_modules (
  echo.
  echo   First run detected - installing dependencies. This can take a minute.
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo   Dependency install failed. Check the output above.
    echo.
    pause
    exit /b 1
  )
)

REM --- Open the browser once the server is likely up ------------------------
REM  Wait ~7s in the background, then open the default browser.
start "" powershell -NoProfile -Command "Start-Sleep -Seconds 7; Start-Process 'http://localhost:3000'"

REM --- Start the dev server (foreground — logs stay visible) ----------------
echo.
echo   WorkHop is starting. Once you see "Ready", open:
echo.
echo       http://localhost:3000
echo.
echo   Demo logins:
echo       Candidate   priya@workhop.dev    Demo#12345
echo       Employer    ravi@workhop.dev     Demo#12345
echo.
echo   Press Ctrl+C to stop.
echo.

call npm run dev

REM If npm exits, hold the window so errors don't vanish.
echo.
echo   The server stopped. Press any key to close.
pause >nul
endlocal
