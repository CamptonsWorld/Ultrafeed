@echo off
setlocal
title Ultrafeed
set "HERE=%~dp0"
set "DEST=%USERPROFILE%\Ultrafeed"

echo.
echo   Ultrafeed
echo   ---------

if not exist "%HERE%manifest.json" goto zipped
if not exist "%HERE%src\app\app.js" goto zipped

rem A folder of yours that happens to have the same name is left alone.
if not exist "%DEST%\" goto copy
if exist "%DEST%\src\app\app.js" goto copy
set "DEST=%USERPROFILE%\Ultrafeed Extension"

:copy
if /i "%HERE%"=="%DEST%\" goto browser
echo   Copying to %DEST%
if exist "%DEST%\src" rd /s /q "%DEST%\src"
xcopy "%HERE%src" "%DEST%\src\" /e /i /y /q >nul || goto failed
xcopy "%HERE%icons" "%DEST%\icons\" /e /i /y /q >nul || goto failed
copy /y "%HERE%manifest.json" "%DEST%\" >nul || goto failed
copy /y "%HERE%Install Guide.html" "%DEST%\" >nul || goto failed

:browser
set "APP=chrome"
set "PAGE=chrome://extensions"
reg query "HKLM\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && goto open
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1 && goto open
set "APP=msedge"
set "PAGE=edge://extensions"

:open
rem Browsers don't let a file open their extensions page, so its address goes on the clipboard.
<nul set /p "=%PAGE%" | clip
start "" %APP% "%DEST%\Install Guide.html"
echo   Done. The guide is open in your browser, with 3 short steps left.
echo.
echo   You can close this window, and delete the folder you downloaded.
echo.
pause
exit /b 0

:zipped
echo   This is still inside the zip.
echo   Close this window, right-click the zip, choose Extract All,
echo   then double-click Start Here in the new folder.
echo.
pause
exit /b 1

:failed
echo   Couldn't copy the files to %DEST%
echo   Close your browser and run Start Here again.
echo.
pause
exit /b 1
