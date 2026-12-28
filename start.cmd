@echo off
rem Starts Keepup on http://127.0.0.1:3210 (this computer only).
rem Use "start.cmd rebuild" after changing the code.
cd /d "%~dp0"
if not exist node_modules call npm install || goto :failed
if /i "%~1"=="rebuild" if exist .next rmdir /s /q .next
if not exist .next\BUILD_ID call npm run build || goto :failed
if not defined KEEPUP_NO_BROWSER start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 60; $i++) { try { $null = Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3210; Start-Process http://127.0.0.1:3210; break } catch { Start-Sleep 1 } }"
call npm run start
if errorlevel 1 goto :failed
exit /b 0
:failed
echo.
echo Keepup did not start. The error is above.
pause
exit /b 1
