# Regenerates the B+ mark everywhere it appears, from one set of outlines:
#   - the extension icons (public/icon/*.png, picked up by WXT) and the Chrome Web Store icon (store/icon-128.png)
#   - the SVG path data the in-page UI draws the mark and the logo with (src/ui/brandMarkPaths.ts)
# Windows only: draws with System.Drawing, so no packages are needed. Downloads the logo's font. Run: powershell -File scripts/generate-icons.ps1
param([string]$ProjectRoot = (Split-Path $PSScriptRoot -Parent))
Add-Type -AssemblyName System.Drawing

$brandRed = [System.Drawing.ColorTranslator]::FromHtml('#FC4D50')
# The mark is designed on a square of this many units; every output scales it.
$markSize = 100
$cornerRadius = $markSize * 0.22
$lettersWidth = $markSize * 0.66
$fontEmSize = 100
# The logo: the mark, then "Booth Plus" with its capitals centred on the mark's height.
$wordmarkCapitalHeight = 56
$wordmarkGap = 28
# Noto Sans JP SemiBold (SIL Open Font License), cut down to the letters the wordmark uses.
$wordmarkFontCssUrl = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@600&text=BPhlostu'
$svgDecimals = 2
$invariantCulture = [System.Globalization.CultureInfo]::InvariantCulture

# GraphicsPath point types: the low bits give the kind, the high bit closes the subpath.
$pathPointKindMask = 0x07
$pathPointStart = 0
$pathPointLine = 1
$pathPointBezier = 3
$pathPointCloseFlag = 0x80

function New-TilePath {
  $diameter = $cornerRadius * 2
  $far = $markSize - $diameter
  $tile = New-Object System.Drawing.Drawing2D.GraphicsPath
  $tile.AddArc(0, 0, $diameter, $diameter, 180, 90)
  $tile.AddArc($far, 0, $diameter, $diameter, 270, 90)
  $tile.AddArc($far, $far, $diameter, $diameter, 0, 90)
  $tile.AddArc(0, $far, $diameter, $diameter, 90, 90)
  $tile.CloseFigure()
  return , $tile
}

# The lettering as outlines, centered on its drawn bounds rather than the font's line box, so it sits in
# the middle of the tile and no longer depends on which fonts the viewer has.
function New-GlyphPath([System.Drawing.FontFamily]$family, [string]$text) {
  $glyph = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glyph.AddString($text, $family, 0, $fontEmSize, (New-Object System.Drawing.PointF 0, 0), [System.Drawing.StringFormat]::GenericTypographic)
  return , $glyph
}

function New-LettersPath {
  $family = New-Object System.Drawing.FontFamily 'Segoe UI Black'
  # The font sets "+" on the math axis, below the middle of the capital B; lift it to the B's middle
  # and keep the horizontal spacing the font gives "B+".
  $pair = (New-GlyphPath $family 'B+').GetBounds()
  $letters = New-GlyphPath $family 'B'
  $capital = $letters.GetBounds()
  $plus = New-GlyphPath $family '+'
  $plusBounds = $plus.GetBounds()
  $plusShift = New-Object System.Drawing.Drawing2D.Matrix
  $plusShift.Translate(
    ($pair.Right - $plusBounds.Right),
    (($capital.Y + $capital.Height / 2) - ($plusBounds.Y + $plusBounds.Height / 2)))
  $plus.Transform($plusShift)
  $letters.AddPath($plus, $false)

  $bounds = $letters.GetBounds()
  $scale = $lettersWidth / $bounds.Width
  $matrix = New-Object System.Drawing.Drawing2D.Matrix
  $matrix.Translate($markSize / 2, $markSize / 2)
  $matrix.Scale($scale, $scale)
  $matrix.Translate(-($bounds.X + $bounds.Width / 2), -($bounds.Y + $bounds.Height / 2))
  $letters.Transform($matrix)
  return , $letters
}

function Get-WordmarkFontFile {
  $css = (Invoke-WebRequest -UseBasicParsing $wordmarkFontCssUrl -UserAgent 'curl').Content
  if ($css -notmatch "url\(([^)]+)\) format\('truetype'\)") { throw 'Google Fonts did not offer a TrueType file' }
  $file = Join-Path ([System.IO.Path]::GetTempPath()) 'booth-plus-wordmark.ttf'
  Invoke-WebRequest -UseBasicParsing $Matches[1] -OutFile $file
  return $file
}

# The two words of the logo as separate outlines, because they differ in colour, placed in the mark's units.
function New-WordmarkPaths {
  $fonts = New-Object System.Drawing.Text.PrivateFontCollection
  $fonts.AddFontFile((Get-WordmarkFontFile))
  $family = $fonts.Families[0]
  $capital = (New-GlyphPath $family 'B').GetBounds()
  $both = (New-GlyphPath $family 'Booth Plus').GetBounds()
  $booth = New-GlyphPath $family 'Booth'
  $plus = New-GlyphPath $family 'Plus'
  # Keeps the word space the font gives "Booth Plus".
  $plusShift = New-Object System.Drawing.Drawing2D.Matrix
  $plusShift.Translate($both.Right - $plus.GetBounds().Right, 0)
  $plus.Transform($plusShift)

  $scale = $wordmarkCapitalHeight / $capital.Height
  $matrix = New-Object System.Drawing.Drawing2D.Matrix
  $matrix.Translate($markSize + $wordmarkGap, $markSize / 2)
  $matrix.Scale($scale, $scale)
  $matrix.Translate(-$both.X, -($capital.Y + $capital.Height / 2))
  $booth.Transform($matrix)
  $plus.Transform($matrix)
  return $booth, $plus
}

function Format-Point([System.Drawing.PointF]$point) {
  $x = [math]::Round($point.X, $svgDecimals).ToString($invariantCulture)
  $y = [math]::Round($point.Y, $svgDecimals).ToString($invariantCulture)
  return "$x $y"
}

function ConvertTo-SvgPathData([System.Drawing.Drawing2D.GraphicsPath]$path) {
  $points = $path.PathPoints
  $types = $path.PathTypes
  $commands = New-Object System.Collections.Generic.List[string]
  $index = 0
  while ($index -lt $points.Length) {
    $kind = $types[$index] -band $pathPointKindMask
    if ($kind -eq $pathPointBezier) {
      $commands.Add('C' + (Format-Point $points[$index]) + ' ' + (Format-Point $points[$index + 1]) + ' ' + (Format-Point $points[$index + 2]))
      $last = $index + 2
    } elseif ($kind -eq $pathPointLine) {
      $commands.Add('L' + (Format-Point $points[$index]))
      $last = $index
    } elseif ($kind -eq $pathPointStart) {
      $commands.Add('M' + (Format-Point $points[$index]))
      $last = $index
    } else {
      throw "Unexpected path point type $($types[$index])"
    }
    if ($types[$last] -band $pathPointCloseFlag) { $commands.Add('Z') }
    $index = $last + 1
  }
  return $commands -join ''
}

function New-Icon([int]$canvasSize, [int]$artworkSize, [string]$path, $tile, $letters) {
  $bitmap = New-Object System.Drawing.Bitmap $canvasSize, $canvasSize
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = 'AntiAlias'
  $graphics.Clear([System.Drawing.Color]::Transparent)
  $offset = ($canvasSize - $artworkSize) / 2
  $graphics.TranslateTransform($offset, $offset)
  $graphics.ScaleTransform($artworkSize / $markSize, $artworkSize / $markSize)
  $graphics.FillPath((New-Object System.Drawing.SolidBrush $brandRed), $tile)
  $graphics.FillPath([System.Drawing.Brushes]::White, $letters)
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}

$tile = New-TilePath
$letters = New-LettersPath
$boothWord, $plusWord = New-WordmarkPaths
$logoWidth = [math]::Ceiling($plusWord.GetBounds().Right)

$iconDirectory = Join-Path $ProjectRoot 'public/icon'
$storeDirectory = Join-Path $ProjectRoot 'store'
New-Item -ItemType Directory -Force $iconDirectory, $storeDirectory | Out-Null
foreach ($size in 16, 32, 48, 128) {
  New-Icon $size $size (Join-Path $iconDirectory "$size.png") $tile $letters
}
# Chrome Web Store: 128x128 with the artwork in the middle 96x96 and transparent padding around it.
New-Icon 128 96 (Join-Path $storeDirectory 'icon-128.png') $tile $letters

$source = @"
// Generated by scripts/generate-icons.ps1 from the outlines it also draws public/icon/*.png with. Do not edit by hand.
export const BRAND_MARK_VIEW_BOX = '0 0 $markSize $markSize';
export const BRAND_MARK_TILE_PATH = '$(ConvertTo-SvgPathData $tile)';
// Drawn with the even-odd rule, as System.Drawing fills it, so the counters of the B stay open.
export const BRAND_MARK_LETTERS_PATH = '$(ConvertTo-SvgPathData $letters)';
// The logo is the mark above followed by these two words, all in the same units.
export const LOGO_VIEW_BOX = '0 0 $logoWidth $markSize';
export const LOGO_BOOTH_PATH = '$(ConvertTo-SvgPathData $boothWord)';
export const LOGO_PLUS_PATH = '$(ConvertTo-SvgPathData $plusWord)';

"@
$source = $source -replace "`r`n", "`n"
[System.IO.File]::WriteAllText((Join-Path $ProjectRoot 'src/ui/brandMarkPaths.ts'), $source, (New-Object System.Text.UTF8Encoding $false))
