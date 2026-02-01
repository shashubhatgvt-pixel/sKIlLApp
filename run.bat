@echo off
echo ========================================
echo   SkillSwap Launcher
echo ========================================
echo.

python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python not found
    echo Install Python 3.8+ from python.org
    pause
    exit /b 1
)

echo Installing packages...
pip install -r requirements.txt

echo.
echo Starting SkillSwap...
echo 📡 Local: http://localhost:5000
echo.

python app.py

if errorlevel 1 (
    echo.
    echo ❌ Server failed to start
    echo Try: python app.py --port=5001
    pause
)