Set-Location $PSScriptRoot
Start-Process powershell -ArgumentList '-NoExit', '-Command', '.\venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000'
npm run dev