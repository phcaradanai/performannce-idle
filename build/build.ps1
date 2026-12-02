# Builds the CORE DEFENDER installer: dist\CoreDefenderSetup-<version>.exe
# Needs only what Windows ships (PowerShell 5 and the .NET Framework C# compiler) plus a Node.js runtime to bundle.
#   build.ps1 [-Node <path to node.exe>]
param([string]$Node = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root 'dist'
$work = Join-Path $dist ('.build-' + [Guid]::NewGuid().ToString('N'))
$stage = Join-Path $work 'stage'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Import-Module (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1')

function Get-Sha256([string]$Path) {
    $algorithm = [Security.Cryptography.SHA256]::Create()
    $file = [IO.File]::OpenRead($Path)
    try { [BitConverter]::ToString($algorithm.ComputeHash($file)).Replace('-', '') }
    finally { $file.Dispose(); $algorithm.Dispose() }
}

$version = ([regex]::Match((Get-Content (Join-Path $root 'server\server.js') -Raw), "VERSION = '([^']+)'")).Groups[1].Value
if (-not $version) { throw 'could not read VERSION from server.js' }
if ((Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version -ne $version) {
    throw 'package.json and server.js must have the same version'
}
if (-not $Node) { $Node = (& (Get-Command node -ErrorAction Stop).Source -p 'process.execPath').Trim() }   # the real file, not a version-manager shim
$nodeDir = Split-Path $Node -Parent
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw 'the .NET Framework C# compiler was not found' }
Write-Host "Building Core Defender $version with Node $(& $Node --version)"

New-Item -ItemType Directory -Force $stage | Out-Null
try {

    # ---- the app (never any personal data: saves, chronicle, photos, preferences, logs)
    $app = Join-Path $stage 'app'
    New-Item -ItemType Directory -Force $app | Out-Null
    Copy-Item (Join-Path $root 'public') (Join-Path $app 'public') -Recurse
    Copy-Item (Join-Path $root 'assets') (Join-Path $app 'assets') -Recurse
    $srcServer = Join-Path $root 'server'
    $appServer = Join-Path $app 'server'
    New-Item -ItemType Directory -Path $appServer | Out-Null
    foreach ($file in 'server.js', 'hr.js', 'probe.ps1', 'procs.ps1', 'shell.ps1') {
        Copy-Item -LiteralPath (Join-Path $srcServer $file) -Destination $appServer
    }
    Copy-Item -LiteralPath (Join-Path $srcServer 'webview2') -Destination $appServer -Recurse
    Copy-Item (Join-Path $root 'README.md') $app
    foreach ($f in 'EULA-beta.txt', 'THIRD_PARTY_NOTICES.txt') { Copy-Item (Join-Path $root $f) $stage }

    # ---- the Node runtime (MIT) and its licence text
    $rt = Join-Path $stage 'runtime'
    New-Item -ItemType Directory -Force $rt | Out-Null
    Copy-Item $Node (Join-Path $rt 'node.exe')
    if (Test-Path (Join-Path $nodeDir 'LICENSE')) { Copy-Item (Join-Path $nodeDir 'LICENSE') (Join-Path $rt 'LICENSE.node.txt') } else { throw 'Node LICENSE not found next to node.exe' }
    $sig = Get-AuthenticodeSignature $Node
    Write-Host "node.exe signature: $($sig.Status) ($($sig.SignerCertificate.Subject))"

    # ---- launcher script (wscript is signed by Windows; an unsigned native launcher is flagged by antivirus)
    Copy-Item (Join-Path $root 'Core Defender.vbs') $stage
    $common = @('/nologo', '/optimize+', '/warn:3', "/win32icon:$(Join-Path $root 'assets\core-defender.ico')", "/win32manifest:$(Join-Path $PSScriptRoot 'app.manifest')", '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll')

    # ---- include Microsoft's signed bootstrapper for machines without WebView2
    $bootstrapper = Join-Path $work 'MicrosoftEdgeWebview2Setup.exe'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -UseBasicParsing -OutFile $bootstrapper -TimeoutSec 60
    $webSignature = Get-AuthenticodeSignature -FilePath $bootstrapper
    if ($webSignature.Status -ne 'Valid' -or $webSignature.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false) -ne 'Microsoft Corporation') {
        throw ("WebView2 bootstrapper signature is not valid: {0}" -f $webSignature.Status)
    }

    # ---- payload and setup
    $zip = Join-Path $work 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)
    $info = Join-Path $work 'BuildInfo.g.cs'
    $revision = if ($version -match '-beta\.(\d+)$') { $Matches[1] } else { '0' }
    $fileVersion = ($version -split '-', 2)[0] + '.' + $revision
    @"
[assembly: System.Reflection.AssemblyTitle("Core Defender Setup")]
[assembly: System.Reflection.AssemblyProduct("Core Defender")]
[assembly: System.Reflection.AssemblyInformationalVersion("$version")]
[assembly: System.Reflection.AssemblyFileVersion("$fileVersion")]
static class BuildInfo { public const string Version = "$version"; }
"@ | Set-Content $info -Encoding ASCII
    $name = "CoreDefenderSetup-$version.exe"
    $compiled = Join-Path $work $name
    & $csc @common /target:winexe "/out:$compiled" "/resource:$zip,payload.zip" "/resource:$bootstrapper,webview2-setup.exe" '/reference:System.IO.Compression.dll' '/reference:System.IO.Compression.FileSystem.dll' '/reference:System.Management.dll' (Join-Path $PSScriptRoot 'Setup.cs') $info
    if ($LASTEXITCODE) { throw 'setup failed to compile' }
    $out = Join-Path $dist $name
    Move-Item -LiteralPath $compiled -Destination $out -Force
    $hash = Get-Sha256 $out
    Get-ChildItem -LiteralPath $dist -Filter 'CoreDefenderSetup-*.exe' -File | Sort-Object Name | ForEach-Object {
        $digest = Get-Sha256 $_.FullName
        "$digest *$($_.Name)"
    } | Set-Content (Join-Path $dist 'SHA256SUMS.txt') -Encoding ASCII
    Write-Host ("Built {0} ({1:N1} MB)`nSHA256 {2}" -f $out, ((Get-Item $out).Length / 1MB), $hash)
}
finally {
    $resolvedWork = (Resolve-Path -LiteralPath $work -ErrorAction SilentlyContinue).ProviderPath
    $resolvedDist = (Resolve-Path -LiteralPath $dist).ProviderPath
    if ($resolvedWork -and (Split-Path $resolvedWork -Parent) -eq $resolvedDist -and (Split-Path $resolvedWork -Leaf) -like '.build-*') {
        Remove-Item -LiteralPath $resolvedWork -Recurse -Force
    }
}
