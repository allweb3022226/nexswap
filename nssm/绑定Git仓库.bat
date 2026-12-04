@echo off
chcp 65001 >nul
setlocal

set "ROOT_DIR=%~dp0.."
set "REPO_URL=https://github.com/allweb3022226/nexswap.git"

cd /d "%ROOT_DIR%"
echo ============================================
echo 项目目录: %CD%
echo 远程仓库: %REPO_URL%
echo ============================================

if exist "uchange-backend\.env" (
    copy /Y "uchange-backend\.env" "uchange-backend\.env.bak" >nul
    echo [备份] 已备份 uchange-backend\.env 到 uchange-backend\.env.bak
)

if not exist ".git" (
    git init
    if %errorlevel% neq 0 goto :fail
)

git remote get-url origin >nul 2>&1
if %errorlevel% neq 0 (
    git remote add origin "%REPO_URL%"
) else (
    git remote set-url origin "%REPO_URL%"
)
if %errorlevel% neq 0 goto :fail

echo [1/3] 正在拉取远程分支信息...
git fetch origin
if %errorlevel% neq 0 goto :fail

echo [2/3] 正在同步代码到 origin/main...
git reset --hard origin/main
if %errorlevel% neq 0 goto :fail

echo [3/3] 正在绑定本地 main 分支...
git branch -M main
git branch --set-upstream-to=origin/main main
if %errorlevel% neq 0 goto :fail

echo.
echo [完成] Git 仓库已绑定成功！以后可以直接运行「更新代码并重启.bat」。
pause
exit /b 0

:fail
echo.
echo [错误] 执行失败，请检查网络或 Git 是否已安装。
pause
exit /b 1
