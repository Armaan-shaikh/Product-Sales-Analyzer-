@echo off
setlocal
title PIO Analyser - Local Server

set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
set "RUNTIME_DIR=%APP_DIR%\runtime"

if not exist "%APP_DIR%\server.ts" (
  echo [ERROR] Could not find "%APP_DIR%\server.ts".
  echo Keep "Start PIO Analyser.bat" inside the "Product-Sales-Analyzer-" folder.
  pause
  exit /b 1
)

rem 1. Prefer bundled portable Node.js v24 runtime so no global install is required
if exist "%RUNTIME_DIR%\node.exe" (
  set "PATH=%RUNTIME_DIR%;%PATH%"
  set "NODE_EXE=%RUNTIME_DIR%\node.exe"
  set "NPM_CMD=%RUNTIME_DIR%\npm.cmd"
) else (
  where node >nul 2>&1
  if errorlevel 1 (
    echo Bundled runtime and global Node.js not found. Downloading portable Node.js v24...
    mkdir "%RUNTIME_DIR%" 2>nul
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $idx=Invoke-RestMethod 'https://nodejs.org/dist/index.json'; $ver=($idx | Where-Object { $_.version -like 'v24.*' } | Select-Object -First 1).version; if(-not $ver){ throw 'Could not resolve Node v24 release' }; $url='https://nodejs.org/dist/'+$ver+'/node-'+$ver+'-win-x64.zip'; $zip=Join-Path $env:TEMP 'node-portable.zip'; Invoke-WebRequest -Uri $url -OutFile $zip; Expand-Archive -Path $zip -DestinationPath $env:TEMP -Force; $dir=Get-ChildItem $env:TEMP -Directory -Filter ('node-'+$ver+'-win-x64') | Select-Object -First 1; Copy-Item (Join-Path $dir.FullName '*') '%RUNTIME_DIR%' -Recurse -Force; Remove-Item $zip -Force; Remove-Item $dir.FullName -Recurse -Force"
    if not exist "%RUNTIME_DIR%\node.exe" (
      echo [ERROR] Failed to set up Node.js automatically. Please install Node.js 22+ from https://nodejs.org/
      pause
      exit /b 1
    )
    set "PATH=%RUNTIME_DIR%;%PATH%"
    set "NODE_EXE=%RUNTIME_DIR%\node.exe"
    set "NPM_CMD=%RUNTIME_DIR%\npm.cmd"
  ) else (
    set "NODE_EXE=node"
    set "NPM_CMD=npm.cmd"
  )
)

cd /d "%APP_DIR%"

rem 2. Install npm packages automatically if node_modules is missing
if not exist "node_modules" (
  echo Installing app dependencies...
  call "%NPM_CMD%" install --no-audit --no-fund
  if errorlevel 1 (
    echo Retrying dependency install with --legacy-peer-deps...
    call "%NPM_CMD%" install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [ERROR] Failed to install dependencies.
      pause
      exit /b 1
    )
  )
)

rem 3. Build frontend bundle automatically if dist/ is missing
if not exist "dist\index.html" (
  echo Building frontend bundle...
  call "%NPM_CMD%" run build
  if errorlevel 1 (
    echo [ERROR] Failed to build frontend bundle.
    pause
    exit /b 1
  )
)

rem 4. If server is already running on port 3000, just open the browser
powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; try { $null = Invoke-RestMethod -Uri 'http://localhost:3000/api/health' -TimeoutSec 2; exit 0 } catch { exit 1 }"
if %errorlevel%==0 (
  echo PIO Analyser is already running on http://localhost:3000
  start "" "http://localhost:3000"
  exit /b 0
)

rem 5. Start local server in production mode and open browser once ready
set "NODE_ENV=production"
echo Starting PIO Analyser on http://localhost:3000 ...
echo Keep this window open while using the app. Press Ctrl+C or close this window to stop.
echo.

start "" /b powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; for($i=0;$i -lt 40;$i++){ try { $null = Invoke-RestMethod -Uri 'http://localhost:3000/api/health' -TimeoutSec 1; Start-Process 'http://localhost:3000'; break } catch { Start-Sleep -Milliseconds 500 } }"
"%NODE_EXE%" server.ts
if errorlevel 1 (
  echo.
  echo [ERROR] Server stopped unexpectedly.
  pause
)
