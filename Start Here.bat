@echo off
setlocal
title Ultrafeed
set "HERE=%~dp0"
set "DEST=%USERPROFILE%\Ultrafeed"
if not defined UF_ZIP set "UF_ZIP=https://github.com/CamptonsWorld/Ultrafeed/archive/refs/heads/main.zip"

rem Run from the installed folder, this gets the newest version. A copy does it, so this file can be replaced too.
if /i "%HERE%"=="%DEST%\" goto again
if /i "%HERE%"=="%DEST% Extension\" goto again
goto begin
:again
copy /y "%~f0" "%TEMP%\Ultrafeed Start.bat" >nul && "%TEMP%\Ultrafeed Start.bat"

:begin
echo.
echo   Ultrafeed
echo   ---------
set "FROM=%HERE%"
if exist "%HERE%manifest.json" if exist "%HERE%src\app\app.js" if exist "%HERE%guide\guide.js" goto place

rem Double-clicked inside the zip, or on its own: get the rest.
echo   Downloading Ultrafeed...
set "GET=%TEMP%\Ultrafeed download"
if exist "%GET%" rd /s /q "%GET%"
md "%GET%\files" || goto offline
"%SystemRoot%\System32\curl.exe" -fsSL -o "%GET%\u.zip" "%UF_ZIP%" || goto offline
"%SystemRoot%\System32\tar.exe" -xf "%GET%\u.zip" -C "%GET%\files" || goto offline
for /d %%d in ("%GET%\files\*") do set "FROM=%%d\"
if not exist "%FROM%src\app\app.js" goto offline

:place
rem A folder of yours that happens to have the same name is left alone.
if exist "%DEST%\" if not exist "%DEST%\src\app\app.js" set "DEST=%USERPROFILE%\Ultrafeed Extension"
set "PART="
if exist "%DEST%\src\app\app.js" set "PART=#update"

echo   Copying to %DEST%
if exist "%DEST%\src" rd /s /q "%DEST%\src"
xcopy "%FROM%src" "%DEST%\src\" /e /i /y /q >nul || goto failed
xcopy "%FROM%icons" "%DEST%\icons\" /e /i /y /q >nul || goto failed
xcopy "%FROM%guide" "%DEST%\guide\" /e /i /y /q >nul || goto failed
copy /y "%FROM%manifest.json" "%DEST%\" >nul || goto failed
copy /y "%FROM%Install Guide.html" "%DEST%\" >nul || goto failed
copy /y "%FROM%Start Here.bat" "%DEST%\" >nul || goto failed
if defined GET rd /s /q "%GET%"

set "APP=chrome"
set "PAGE=chrome://extensions"
reg query "HKLM\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && goto open
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && goto open
set "APP=msedge"
set "PAGE=edge://extensions"

:open
rem Browsers don't let a file open their extensions page, so its address goes on the clipboard.
<nul set /p "=%PAGE%" | clip
start "" %APP% "file:///%DEST:\=/%/Install Guide.html%PART%"
echo.
if defined PART goto updated
echo   Done. The guide is open in your browser and shows the rest.
goto end
:updated
echo   Updated. Last thing: on the extensions page, press the round arrow
echo   on Ultrafeed's card. The guide in your browser shows where.
:end
echo.
echo   You can close this window, and delete what you downloaded.
echo   For a newer version later, double-click Start Here in
echo   %DEST%
echo.
pause
exit /b 0

:offline
echo.
echo   Couldn't download the rest of Ultrafeed.
echo   Check your internet and try again. Or right-click the zip,
echo   choose Extract All, and double-click Start Here in the new folder.
echo.
pause
exit /b 1

:failed
echo.
echo   Couldn't copy the files to %DEST%
echo   Close your browser and double-click Start Here again.
echo.
pause
exit /b 1
