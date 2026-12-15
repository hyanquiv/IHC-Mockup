@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo DATAFORGE — Iniciando servidor local y Evaluacion Empirica UX (?eval=1)
echo ============================================================================

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 run_demo.py %*
    goto :done
)

where python >nul 2>nul
if %errorlevel%==0 (
    python run_demo.py %*
    goto :done
)

where python3 >nul 2>nul
if %errorlevel%==0 (
    python3 run_demo.py %*
    goto :done
)

echo.
echo [ERROR] No se encontro Python 3 en el sistema.
echo Instala Python 3 para iniciar el servidor local y guardar las sesiones ZIP en evaluaciones_usuarios\.
echo.
pause
exit /b 1

:done
if %errorlevel% neq 0 (
    echo.
    echo El servidor termino con codigo de error %errorlevel%.
    pause
)
endlocal
