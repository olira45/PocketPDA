@echo off
setlocal
set "ROOT=%~dp0"
start "" cmd /c "npx --yes serve -s "%ROOT%app" -l 4173"
timeout /t 2 /nobreak >nul
if exist "%ProgramFiles%GoogleChromeApplicationchrome.exe" (
  start "" "%ProgramFiles%GoogleChromeApplicationchrome.exe" --app=http://localhost:4173 --user-data-dir="%ROOT%portable-profile"
) else if exist "%ProgramFiles(x86)%MicrosoftEdgeApplicationmsedge.exe" (
  start "" "%ProgramFiles(x86)%MicrosoftEdgeApplicationmsedge.exe" --app=http://localhost:4173 --user-data-dir="%ROOT%portable-profile"
) else (
  start "" http://localhost:4173
)
