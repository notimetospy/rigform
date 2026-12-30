@echo off
cd /d "%~dp0"
echo Rigform - http://127.0.0.1:3120/models
call npm run local
if errorlevel 1 pause
