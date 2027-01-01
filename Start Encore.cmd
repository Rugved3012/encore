@echo off
cd /d "%~dp0"
if not exist node_modules call npm ci
start "" "http://localhost:4317"
npm run dev
if errorlevel 1 pause
