# Regenerates the extension icons (public/icon/*.png, picked up by WXT) and the Chrome Web Store icon (store/icon-128.png).
# Windows only: draws with System.Drawing, so no packages are needed. Run: powershell -File scripts/generate-icons.ps1
param([string]$ProjectRoot = (Split-Path $PSScriptRoot -Parent))
Add-Type -AssemblyName System.Drawing

$brandRed = [System.Drawing.ColorTranslator]::FromHtml('#FC4D50')

# Draws the B+ mark: a rounded red square with white lettering, artworkSize wide, centered on a canvasSize canvas.
function New-Icon([int]$canvasSize, [int]$artworkSize, [string]$path) {
  $bitmap = New-Object System.Drawing.Bitmap $canvasSize, $canvasSize
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = 'AntiAlias'
  $graphics.TextRenderingHint = 'AntiAliasGridFit'
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $offset = ($canvasSize - $artworkSize) / 2
  $radius = $artworkSize * 0.22
  $diameter = $radius * 2
  $square = New-Object System.Drawing.Drawing2D.GraphicsPath
  $square.AddArc($offset, $offset, $diameter, $diameter, 180, 90)
  $square.AddArc($offset + $artworkSize - $diameter, $offset, $diameter, $diameter, 270, 90)
  $square.AddArc($offset + $artworkSize - $diameter, $offset + $artworkSize - $diameter, $diameter, $diameter, 0, 90)
  $square.AddArc($offset, $offset + $artworkSize - $diameter, $diameter, $diameter, 90, 90)
  $square.CloseFigure()
  $graphics.FillPath((New-Object System.Drawing.SolidBrush $brandRed), $square)

  # Lettering as a path so it can be centered on its drawn bounds rather than the font's line box.
  $family = New-Object System.Drawing.FontFamily 'Segoe UI Black'
  $text = New-Object System.Drawing.Drawing2D.GraphicsPath
  $text.AddString('B+', $family, 0, 100, (New-Object System.Drawing.PointF 0, 0), [System.Drawing.StringFormat]::GenericTypographic)
  $bounds = $text.GetBounds()
  $scale = ($artworkSize * 0.66) / $bounds.Width
  $matrix = New-Object System.Drawing.Drawing2D.Matrix
  $matrix.Translate($canvasSize / 2, $canvasSize / 2)
  $matrix.Scale($scale, $scale)
  $matrix.Translate(-($bounds.X + $bounds.Width / 2), -($bounds.Y + $bounds.Height / 2))
  $text.Transform($matrix)
  $graphics.FillPath([System.Drawing.Brushes]::White, $text)

  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}

$iconDirectory = Join-Path $ProjectRoot 'public/icon'
$storeDirectory = Join-Path $ProjectRoot 'store'
New-Item -ItemType Directory -Force $iconDirectory, $storeDirectory | Out-Null
foreach ($size in 16, 32, 48, 128) {
  New-Icon $size $size (Join-Path $iconDirectory "$size.png")
}
# Chrome Web Store: 128x128 with the artwork in the middle 96x96 and transparent padding around it.
New-Icon 128 96 (Join-Path $storeDirectory 'icon-128.png')
