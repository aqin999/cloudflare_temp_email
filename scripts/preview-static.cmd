@echo off
chcp 65001 >nul
cd /d "%~dp0.."
if not exist "out\index.html" (
  echo out\index.html not found. Building first...
  call scripts\build-static.cmd
)
echo Previewing static export directory: out
call npx wrangler pages dev out
pause