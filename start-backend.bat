@echo off
title ChessMaster Backend
echo Starting ChessMaster Backend...
cd /d "%~dp0backend"
node src/server.js
pause
