param([ValidateSet('practice','development','preflight','start','resume')][string]$Mode='development',[ValidateSet('reactive','structured','planning','memory','recovery','guarded','loop','verify')][string[]]$Variant=@('reactive'),[string]$BankDir='',[string]$Reference='',[string]$Digest='')
$ErrorActionPreference='Stop'
$originalHost=$env:OLLAMA_HOST
$originalCloud=$env:OLLAMA_NO_CLOUD
$server=$null
Push-Location $PSScriptRoot
try {
    $env:OLLAMA_HOST='127.0.0.1:11687'
    $env:OLLAMA_NO_CLOUD='1'
    New-Item -ItemType Directory -Force runs | Out-Null
    $log="runs/server-$(Get-Date -Format yyyyMMddHHmmssfff).log"
    $server=Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden -PassThru -RedirectStandardError $log
    $ready=$false
    for ($i=0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if ($server.HasExited) {throw "Could not start private server. See $log"}
        try {
            Invoke-RestMethod 'http://127.0.0.1:11687/api/tags' -TimeoutSec 1 | Out-Null
            $ready=$true
            break
        } catch {continue}
    }
    if (!$ready -or $server.HasExited) {throw "Model server not ready. See $log"}
    if ($Mode -eq 'practice') {
        node demo.mjs
    } elseif ($Mode -in @('preflight','start','resume')) {
        if (!$BankDir -or !$Reference) {throw 'Supply BankDir and Reference'}
        if ($Mode -ne 'preflight' -and !$Digest) {throw 'Supply the reviewed digest'}
        node bench/runner.mjs "--$Mode" $BankDir $Reference $Digest
    } else {
        foreach ($v in $Variant) {
            node bench/develop.mjs $v $BankDir
            if ($LASTEXITCODE) {throw "Failed $v. See $log"}
        }
    }
    if ($LASTEXITCODE) {throw "Run failed. See runs and $log"}
} finally {
    if ($server -and !$server.HasExited) {Stop-Process -Id $server.Id -ErrorAction SilentlyContinue}
    $env:OLLAMA_HOST=$originalHost
    $env:OLLAMA_NO_CLOUD=$originalCloud
    Pop-Location
}
