Set-Location $PSScriptRoot
Test-NetConnection 127.0.0.1 -Port 8788
& .\.venv\Scripts\python.exe -c "from server import library_status; import json; print(json.dumps(library_status(),ensure_ascii=False,indent=2))"
