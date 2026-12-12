@echo off
cd /d "%~dp0"
echo Booting Pocket PDA Mark VI - Colossal (v6.0.0) on http://127.0.0.1:4173
python -m http.server 4173 --bind 127.0.0.1
