@echo off
cd /d "%~dp0"
if not exist "postgres/pgsql/bin/pg_ctl.exe" (
    echo PostgreSQL binaries not found in postgres/pgsql/bin
    echo Please ensure extraction is complete.
    pause
    exit /b 1
)

echo Starting PostgreSQL on port 5433...
"postgres/pgsql/bin/pg_ctl.exe" -D "postgres/data" -l "postgres/logfile" start -o "-p 5433"
if %ERRORLEVEL% equ 0 (
    echo PostgreSQL started successfully.
) else (
    echo Failed to start PostgreSQL. Check postgres/logfile for details.
)
pause
