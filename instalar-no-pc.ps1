# Instala o Equilibrio como aplicativo de desktop no Windows.
# Cria atalhos na Area de Trabalho e no Menu Iniciar que abrem o app em janela propria
# (modo aplicativo do Chrome ou Edge), com o icone do Equilibrio.
#
# Uso:
#   powershell -ExecutionPolicy Bypass -File .\instalar-no-pc.ps1
#   powershell -ExecutionPolicy Bypass -File .\instalar-no-pc.ps1 -Remover
#   powershell -ExecutionPolicy Bypass -File .\instalar-no-pc.ps1 -Url http://localhost:5173

param(
    [string]$Url = 'https://equilibrio-workspace.vercel.app',
    [switch]$Remover
)

$ErrorActionPreference = 'Stop'
# "Equilibrio" com acento, montado sem caracteres especiais no arquivo
$appName = 'Equil' + [char]0x00ED + 'brio'

$installDir = Join-Path $env:LOCALAPPDATA 'Equilibrio'
$desktop = [Environment]::GetFolderPath('Desktop')
$startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) ''
$shortcuts = @(
    (Join-Path $desktop "$appName.lnk"),
    (Join-Path $startMenu "$appName.lnk")
)

if ($Remover) {
    foreach ($s in $shortcuts) { if (Test-Path $s) { Remove-Item $s -Force; Write-Host "Removido: $s" } }
    if (Test-Path $installDir) { Remove-Item $installDir -Recurse -Force }
    Write-Host 'Atalhos do Equilibrio removidos. Seus dados continuam salvos no navegador.'
    return
}

# Navegador: Chrome primeiro, depois Edge
$candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $browser) { throw 'Nem Chrome nem Edge foram encontrados.' }

# Icone
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$icon = Join-Path $installDir 'equilibrio.ico'
$localIcon = Join-Path $PSScriptRoot 'public\icons\equilibrio.ico'
if (Test-Path $localIcon) {
    Copy-Item $localIcon $icon -Force
} else {
    Invoke-WebRequest -UseBasicParsing -Uri "$Url/icons/equilibrio.ico" -OutFile $icon
}

# Atalhos
$shell = New-Object -ComObject WScript.Shell
foreach ($path in $shortcuts) {
    $lnk = $shell.CreateShortcut($path)
    $lnk.TargetPath = $browser
    $lnk.Arguments = "--app=$Url"
    $lnk.IconLocation = "$icon,0"
    $lnk.Description = 'Equilibrio - workspace pessoal'
    $lnk.WorkingDirectory = Split-Path $browser
    $lnk.Save()
    Write-Host "Criado: $path"
}

Write-Host ''
Write-Host "Pronto! Abra o '$appName' pela Area de Trabalho ou pelo Menu Iniciar."
Write-Host "Navegador usado: $browser"
Write-Host "Endereco: $Url"
