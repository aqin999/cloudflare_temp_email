@echo off
chcp 65001 >nul
title frontend-next dev server
cd /d "%~dp0.."
echo Current directory: %cd%
echo Starting frontend-next dev server...
echo.
if not exist node_modules (
  echo node_modules not found. Installing dependencies...
  npm install
  if errorlevel 1 goto error
)
npm run dev
if errorlevel 1 goto error
goto end
:error
echo.
echo Startup failed. Please check the error above.
pause
exit /b 1
:end
echo.
echo Dev server exited. Press any key to close.
pause >nul