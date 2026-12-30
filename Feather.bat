@echo off
title Feather (closing this window stops the app)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install the LTS version from https://nodejs.org and try again.
  pause
  exit /b
)
if "%~1"=="" (
  start "Feather" /min "%~f0" run
  exit /b
)
node server.mjs
if errorlevel 1 pause
exit
