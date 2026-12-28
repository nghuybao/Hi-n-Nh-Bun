# Hien Nha Bun - ve bieu tuong ung dung (PNG) tu hinh dau cun cua favicon, dung WPF co san trong Windows.
# Chay lai khi muon doi bieu tuong:
#   powershell -NoProfile -STA -ExecutionPolicy Bypass -File tools/make-icons.ps1
# Tao ra trong assets/icons: icon-192.png, icon-512.png (Android, may tinh), icon-maskable-512.png (Android cat theo hinh tron),
# apple-touch-icon.png (iPhone, iPad tu bo goc).
Add-Type -AssemblyName PresentationCore, WindowsBase
$out = Join-Path $PSScriptRoot '..\assets\icons'
New-Item -ItemType Directory -Force $out | Out-Null

function Col($hex) { [System.Windows.Media.Color][System.Windows.Media.ColorConverter]::ConvertFromString($hex) }
function Fill($hex, $op = 1.0) { $b = New-Object System.Windows.Media.SolidColorBrush (Col $hex); $b.Opacity = $op; $b.Freeze(); $b }
function Geo($d) { [System.Windows.Media.Geometry]::Parse($d) }
function Pt($x, $y) { New-Object System.Windows.Point $x, $y }

# Dau cun ve trong he toa do cua favicon (tam o 0,0; tai cao toi -86, cam o 36)
function Draw-Corgi($dc) {
  $orange = Fill '#DC8E43'
  $dc.DrawGeometry($orange, $null, (Geo 'M-36,-14 C-51,-40 -51,-70 -41,-86 C-26,-79 -10,-57 -6,-34Z M36,-14 C51,-40 51,-70 41,-86 C26,-79 10,-57 6,-34Z'))
  $dc.DrawGeometry((Fill '#F2BF8E'), $null, (Geo 'M-31,-24 C-40,-44 -41,-63 -37,-75 C-28,-68 -18,-54 -14,-38Z M31,-24 C40,-44 41,-63 37,-75 C28,-68 18,-54 14,-38Z'))
  $dc.DrawGeometry($orange, $null, (Geo 'M-46,-4 C-46,-34 -24,-44 0,-44 C24,-44 46,-34 46,-4 C46,18 30,36 0,36 C-30,36 -46,18 -46,-4Z'))
  $dc.DrawGeometry((Fill '#FFF9EE'), $null, (Geo 'M-5,-43.5 C-6,-26 -9,-14 -20,-2 C-32,10 -28,30 0,36 C28,30 32,10 20,-2 C9,-14 6,-26 5,-43.5Z'))
  $blush = Fill '#F2A08E' 0.7
  $dc.DrawEllipse($blush, $null, (Pt -31 7), 7, 4.5)
  $dc.DrawEllipse($blush, $null, (Pt 31 7), 7, 4.5)
  $eye = Fill '#3B2A22'; $shine = Fill '#FFFFFF'
  $dc.DrawEllipse($eye, $null, (Pt -20 -8), 5.6, 5.6)
  $dc.DrawEllipse($eye, $null, (Pt 20 -8), 5.6, 5.6)
  $dc.DrawEllipse($shine, $null, (Pt -18.2 -10.2), 1.9, 1.9)
  $dc.DrawEllipse($shine, $null, (Pt 21.8 -10.2), 1.9, 1.9)
  $dc.DrawEllipse((Fill '#2C2422'), $null, (Pt 0 7), 8, 6)
  $dc.DrawEllipse((Fill '#FFFFFF' 0.45), $null, (Pt -2.6 4.8), 2.6, 1.5)
  $pen = New-Object System.Windows.Media.Pen (Fill '#2C2422'), 2
  $pen.StartLineCap = 'Round'; $pen.EndLineCap = 'Round'; $pen.Freeze()
  $dc.DrawGeometry($null, $pen, (Geo 'M0,13 V16 M0,16 C-2,20 -7,20 -9,17 M0,16 C2,20 7,20 9,17'))
}

# size: canh anh (px); scale, cy: co va vi tri dau cun trong khung 512
function Draw-Icon($size, $scale, $cy, $file) {
  $dv = New-Object System.Windows.Media.DrawingVisual
  $dc = $dv.RenderOpen()
  $k = $size / 512.0
  # Nen kem am, sang o giua, phu kin ca o (iPhone va Android tu bo goc hoac cat tron)
  $bg = New-Object System.Windows.Media.RadialGradientBrush
  $bg.GradientOrigin = (Pt 0.5 0.36); $bg.Center = (Pt 0.5 0.36); $bg.RadiusX = 0.78; $bg.RadiusY = 0.78
  $bg.GradientStops.Add((New-Object System.Windows.Media.GradientStop (Col '#FFF7EA'), 0))
  $bg.GradientStops.Add((New-Object System.Windows.Media.GradientStop (Col '#F4D6AE'), 1))
  $bg.Freeze()
  $dc.DrawRectangle($bg, $null, (New-Object System.Windows.Rect 0, 0, $size, $size))
  $dc.PushTransform((New-Object System.Windows.Media.ScaleTransform $k, $k))
  # Bong mem duoi cam
  $dc.DrawEllipse((Fill '#D9AE7A' 0.45), $null, (Pt 256 ($cy + 36 * $scale + 16)), (44 * $scale), (7 * $scale))
  $dc.PushTransform((New-Object System.Windows.Media.TranslateTransform 256, $cy))
  $dc.PushTransform((New-Object System.Windows.Media.ScaleTransform $scale, $scale))
  Draw-Corgi $dc
  $dc.Pop(); $dc.Pop(); $dc.Pop()
  $dc.Close()
  $bmp = New-Object System.Windows.Media.Imaging.RenderTargetBitmap $size, $size, 96, 96, ([System.Windows.Media.PixelFormats]::Pbgra32)
  $bmp.Render($dv)
  $enc = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bmp))
  $path = Join-Path $out $file
  $fs = [System.IO.File]::Create($path)
  try { $enc.Save($fs) } finally { $fs.Close() }
  Write-Output ("{0}  {1} bytes" -f $file, (Get-Item $path).Length)
}

Draw-Icon 512 2.75 318 'icon-512.png'
Draw-Icon 192 2.75 318 'icon-192.png'
Draw-Icon 180 2.75 318 'apple-touch-icon.png'
# Ban "maskable": Android co the cat thanh hinh tron, nen dau cun nho hon de nam tron trong vung an toan (ban kinh 40%)
Draw-Icon 512 2.2 300 'icon-maskable-512.png'
