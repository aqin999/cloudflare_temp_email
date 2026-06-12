@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo [1/2] Building static site...
call npm run build
if errorlevel 1 (
  echo Build failed. Please check the errors above.
  pause
  exit /b 1
)
if not exist "out\index.html" (
  echo Build finished but out\index.html was not found. Check next.config.js output: 'export'.
  pause
  exit /b 1
)
echo [2/2] Deploying to Cloudflare Pages...
echo If you are not logged in, run wrangler login when prompted.
call npx wrangler pages deploy out
pause