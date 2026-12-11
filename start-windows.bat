@echo off
rem Double-click to run Hypecast on http://localhost:8000 (Windows). Close this window to stop.
cd /d "%~dp0"
echo.
echo   Hypecast is running at http://localhost:8000
echo   Leave this window open while you stream. Close it to stop.
echo.
start "" http://localhost:8000
py -m http.server 8000 2>nul || python -m http.server 8000
pause
