$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$py = Get-Command py -ErrorAction SilentlyContinue
if ($py) { & py -3 -m venv .venv } else { & python -m venv .venv }
if ($LASTEXITCODE -ne 0) { throw 'Python venv failed' }
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw 'Dependencies failed to install' }
& .\.venv\Scripts\python.exe indexer.py
if ($LASTEXITCODE -ne 0) { throw 'Index creation failed' }
Write-Host 'Installation successful. Run START.ps1.'
