# Draws the CORE DEFENDER app icon (a little tower holding the Core's gem) and writes assets\core-defender.ico.
# Run once; the generated .ico is committed so builds do not depend on it.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root 'assets\core-defender.ico'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

function New-Art([int]$n) {
  $bmp = New-Object System.Drawing.Bitmap $n, $n, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $n / 256.0
  function P([double]$x, [double]$y) { New-Object System.Drawing.PointF ([single]($x * $s)), ([single]($y * $s)) }
  # rounded plum tile with a soft sky glow
  $r = 54 * $s
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc(0, 0, $d, $d, 180, 90); $path.AddArc($n - $d - 1, 0, $d, $d, 270, 90)
  $path.AddArc($n - $d - 1, $n - $d - 1, $d, $d, 0, 90); $path.AddArc(0, $n - $d - 1, $d, $d, 90, 90); $path.CloseFigure()
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (P 0 0), (P 0 256), ([System.Drawing.Color]::FromArgb(255, 122, 104, 160)), ([System.Drawing.Color]::FromArgb(255, 66, 52, 92))
  $g.FillPath($bg, $path)
  # sun-like halo behind the tower
  $halo = New-Object System.Drawing.Drawing2D.GraphicsPath
  $halo.AddEllipse([single](40 * $s), [single](14 * $s), [single](176 * $s), [single](176 * $s))
  $hb = New-Object System.Drawing.Drawing2D.PathGradientBrush $halo
  $hb.CenterColor = [System.Drawing.Color]::FromArgb(150, 255, 226, 174); $hb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 255, 226, 174))
  $g.FillPath($hb, $halo)
  # ground
  $gb = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 112, 150, 120))
  $g.FillEllipse($gb, [single](24 * $s), [single](206 * $s), [single](208 * $s), [single](60 * $s))
  # tower body with a lit and a shaded side
  $tw = New-Object System.Drawing.Drawing2D.LinearGradientBrush (P 90 0), (P 166 0), ([System.Drawing.Color]::FromArgb(255, 255, 240, 214)), ([System.Drawing.Color]::FromArgb(255, 214, 192, 176))
  $g.FillRectangle($tw, [single](92 * $s), [single](112 * $s), [single](72 * $s), [single](112 * $s))
  # crenellations
  foreach ($x in 88, 114, 140) { $g.FillRectangle($tw, [single]($x * $s), [single](96 * $s), [single](28 * $s), [single](24 * $s)) }
  # slit window and door
  $dk = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 88, 70, 110))
  $g.FillRectangle($dk, [single](122 * $s), [single](140 * $s), [single](12 * $s), [single](26 * $s))
  $g.FillPie($dk, [single](114 * $s), [single](186 * $s), [single](28 * $s), [single](36 * $s), 180, 180)
  $g.FillRectangle($dk, [single](114 * $s), [single](204 * $s), [single](28 * $s), [single](20 * $s))
  # the Core's gem above the tower
  $gem = New-Object System.Drawing.Drawing2D.GraphicsPath
  $gem.AddPolygon(@((P 128 38), (P 150 66), (P 128 94), (P 106 66)))
  $gg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (P 106 38), (P 150 94), ([System.Drawing.Color]::FromArgb(255, 170, 240, 228)), ([System.Drawing.Color]::FromArgb(255, 70, 170, 168))
  $g.FillPath($gg, $gem)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(180, 255, 255, 255)), ([single](2.5 * $s))
  $g.DrawLine($pen, (P 128 42), (P 118 66))
  $g.Dispose()
  return $bmp
}

$sizes = 256, 48, 32, 24, 16
function Get-Dib($b, [int]$n) {
  # classic 32-bit DIB frame (+ empty AND mask): the form small icon sizes use everywhere, including GDI+
  $ms = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $ms
  $w.Write([uint32]40); $w.Write([int32]$n); $w.Write([int32]($n * 2)); $w.Write([uint16]1); $w.Write([uint16]32)
  $w.Write([uint32]0); $w.Write([uint32]($n * $n * 4)); $w.Write([int32]0); $w.Write([int32]0); $w.Write([uint32]0); $w.Write([uint32]0)
  for ($y = $n - 1; $y -ge 0; $y--) { for ($x = 0; $x -lt $n; $x++) { $c = $b.GetPixel($x, $y); $w.Write([byte]$c.B); $w.Write([byte]$c.G); $w.Write([byte]$c.R); $w.Write([byte]$c.A) } }
  $maskRow = [int]([math]::Ceiling($n / 32.0) * 4)
  $w.Write((New-Object byte[] ($maskRow * $n)))
  $w.Flush(); , $ms.ToArray()
}
$pngs = foreach ($n in $sizes) {
  $b = New-Art $n
  if ($n -ge 256) { $ms = New-Object System.IO.MemoryStream; $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); , $ms.ToArray() }
  else { Get-Dib $b $n }
}
$fs = [System.IO.File]::Create($out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $n = $sizes[$i]; $len = $pngs[$i].Length
  $w.Write([byte]$(if ($n -ge 256) { 0 } else { $n })); $w.Write([byte]$(if ($n -ge 256) { 0 } else { $n }))
  $w.Write([byte]0); $w.Write([byte]0); $w.Write([uint16]1); $w.Write([uint16]32)
  $w.Write([uint32]$len); $w.Write([uint32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close(); $fs.Close()
Write-Host "wrote $out ($((Get-Item $out).Length) bytes)"
