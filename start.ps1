param([int]$Port = 8015)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$academicPhp = (Get-Command php).Source
Push-Location -LiteralPath (Join-Path $PSScriptRoot 'public')
try {
    & $academicPhp -S "127.0.0.1:$Port" '../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php'
} finally {
    Pop-Location
}
