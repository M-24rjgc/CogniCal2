@echo off
cd /d "C:\Users\52376\Desktop"
echo 在可写目录测试 CogniCal...
echo 当前目录: %cd%
echo.

copy "C:\Users\52376\Desktop\CogniCal2\cognical-app\src-tauri\target\release\cognical-app.exe" "cognical-test.exe"
"cognical-test.exe"

echo.
echo 退出码: %errorlevel%
echo 按任意键继续...
pause