# Builds the CORE DEFENDER installer: dist\CoreDefenderSetup-<version>.exe
# Needs only what Windows ships (PowerShell 5 and the .NET Framework C# compiler) plus a Node.js runtime to bundle.
#   build.ps1 [-Node <path to node.exe>]
param([string]$Node = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root 'dist'
$stage = Join-Path $dist 'stage'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$version = ([regex]::Match((Get-Content (Join-Path $root 'server\server.js') -Raw), "VERSION = '([^']+)'")).Groups[1].Value
if (-not $version) { throw 'could not read VERSION from server.js' }
if (-not $Node) { $Node = (& (Get-Command node -ErrorAction Stop).Source -p 'process.execPath').Trim() }   # the real file, not a version-manager shim
$nodeDir = Split-Path $Node -Parent
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw 'the .NET Framework C# compiler was not found' }
Write-Host "Building Core Defender $version with Node $(& $Node --version)"

if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item -ItemType Directory -Force $stage | Out-Null

# ---- the app (never any personal data: saves, chronicle, photos, preferences, logs)
$app = Join-Path $stage 'app'
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $root 'public') (Join-Path $app 'public') -Recurse
Copy-Item (Join-Path $root 'assets') (Join-Path $app 'assets') -Recurse
Copy-Item (Join-Path $root 'server') (Join-Path $app 'server') -Recurse
Get-ChildItem (Join-Path $app 'server') -Recurse -File | Where-Object { $_.Name -match '^(save|ledger|prefs|album)[^\\]*\.json(\.bak)?$|\.log(\.old)?$|\.tmp$|\.bak$' } | Remove-Item -Force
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

# ---- payload and setup
$zip = Join-Path $dist 'payload.zip'
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)
$info = Join-Path $dist 'BuildInfo.g.cs'
"static class BuildInfo { public const string Version = `"$version`"; }" | Set-Content $info -Encoding ASCII
$out = Join-Path $dist "CoreDefenderSetup-$version.exe"
& $csc @common /target:winexe "/out:$out" "/resource:$zip,payload.zip" '/reference:System.IO.Compression.dll' '/reference:System.IO.Compression.FileSystem.dll' '/reference:System.Management.dll' (Join-Path $PSScriptRoot 'Setup.cs') $info
if ($LASTEXITCODE) { throw 'setup failed to compile' }
$hash = (Get-FileHash $out -Algorithm SHA256).Hash
"$hash *$(Split-Path $out -Leaf)" | Set-Content (Join-Path $dist 'SHA256SUMS.txt') -Encoding ASCII
Remove-Item $zip, $info -Force
Write-Host ("Built {0} ({1:N1} MB)`nSHA256 {2}" -f $out, ((Get-Item $out).Length / 1MB), $hash)
