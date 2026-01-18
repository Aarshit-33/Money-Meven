@echo off
cd /d "%~dp0"
echo Stopping PostgreSQL...
"postgres/pgsql/bin/pg_ctl.exe" -D "postgres/data" stop
pause
