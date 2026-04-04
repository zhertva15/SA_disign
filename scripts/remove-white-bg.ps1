param(
  [Parameter(Mandatory = $true)]
  [string]$SourcePath,

  [Parameter(Mandatory = $true)]
  [string]$OutputPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

function Test-Bg {
  param([System.Drawing.Color]$Color)

  $avg = ($Color.R + $Color.G + $Color.B) / 3.0
  $spread = [Math]::Max(
    [Math]::Abs($Color.R - $Color.G),
    [Math]::Max(
      [Math]::Abs($Color.R - $Color.B),
      [Math]::Abs($Color.G - $Color.B)
    )
  )

  return ($avg -ge 236 -and $spread -le 24)
}

[System.IO.Directory]::CreateDirectory((Split-Path -Parent $OutputPath)) | Out-Null

$bitmap = [System.Drawing.Bitmap]::new($SourcePath)
$width = $bitmap.Width
$height = $bitmap.Height
$visited = New-Object "bool[,]" $width, $height
$background = New-Object "bool[,]" $width, $height
$queue = [System.Collections.Generic.Queue[System.Drawing.Point]]::new()

$edgeY = @(0, ($height - 1))
for ($x = 0; $x -lt $width; $x++) {
  foreach ($y in $edgeY) {
    if (-not $visited[$x, $y]) {
      $visited[$x, $y] = $true
      $color = $bitmap.GetPixel($x, $y)
      if (Test-Bg $color) {
        $background[$x, $y] = $true
        $queue.Enqueue([System.Drawing.Point]::new($x, $y))
      }
    }
  }
}

$edgeX = @(0, ($width - 1))
for ($y = 0; $y -lt $height; $y++) {
  foreach ($x in $edgeX) {
    if (-not $visited[$x, $y]) {
      $visited[$x, $y] = $true
      $color = $bitmap.GetPixel($x, $y)
      if (Test-Bg $color) {
        $background[$x, $y] = $true
        $queue.Enqueue([System.Drawing.Point]::new($x, $y))
      }
    }
  }
}

$directions = @(
  [System.Drawing.Point]::new(1, 0),
  [System.Drawing.Point]::new(-1, 0),
  [System.Drawing.Point]::new(0, 1),
  [System.Drawing.Point]::new(0, -1)
)

while ($queue.Count -gt 0) {
  $point = $queue.Dequeue()
  foreach ($direction in $directions) {
    $nextX = $point.X + $direction.X
    $nextY = $point.Y + $direction.Y

    if ($nextX -lt 0 -or $nextX -ge $width -or $nextY -lt 0 -or $nextY -ge $height) {
      continue
    }

    if ($visited[$nextX, $nextY]) {
      continue
    }

    $visited[$nextX, $nextY] = $true
    $color = $bitmap.GetPixel($nextX, $nextY)
    if (Test-Bg $color) {
      $background[$nextX, $nextY] = $true
      $queue.Enqueue([System.Drawing.Point]::new($nextX, $nextY))
    }
  }
}

$result = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$minX = $width
$minY = $height
$maxX = 0
$maxY = 0

for ($x = 0; $x -lt $width; $x++) {
  for ($y = 0; $y -lt $height; $y++) {
    $color = $bitmap.GetPixel($x, $y)

    if ($background[$x, $y]) {
      $result.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, $color.R, $color.G, $color.B))
      continue
    }

    $touchesBg = $false
    foreach ($direction in $directions) {
      $nextX = $x + $direction.X
      $nextY = $y + $direction.Y
      if ($nextX -ge 0 -and $nextX -lt $width -and $nextY -ge 0 -and $nextY -lt $height -and $background[$nextX, $nextY]) {
        $touchesBg = $true
        break
      }
    }

    $avg = ($color.R + $color.G + $color.B) / 3.0
    $spread = [Math]::Max(
      [Math]::Abs($color.R - $color.G),
      [Math]::Max(
        [Math]::Abs($color.R - $color.B),
        [Math]::Abs($color.G - $color.B)
      )
    )

    $alpha = 255
    if ($touchesBg -and $avg -ge 220 -and $spread -le 40) {
      $alpha = [Math]::Max(75, [Math]::Min(255, [int](255 - (($avg - 220) * 3.4))))
    }

    $result.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $color.R, $color.G, $color.B))

    if ($alpha -gt 10) {
      if ($x -lt $minX) { $minX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}

$padding = 8
$cropX = [Math]::Max(0, $minX - $padding)
$cropY = [Math]::Max(0, $minY - $padding)
$cropWidth = [Math]::Min($width - $cropX, ($maxX - $minX + 1) + ($padding * 2))
$cropHeight = [Math]::Min($height - $cropY, ($maxY - $minY + 1) + ($padding * 2))

$cropped = [System.Drawing.Bitmap]::new($cropWidth, $cropHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($cropped)
$destinationRect = [System.Drawing.Rectangle]::new(0, 0, $cropWidth, $cropHeight)
$sourceRect = [System.Drawing.Rectangle]::new($cropX, $cropY, $cropWidth, $cropHeight)
$graphics.DrawImage($result, $destinationRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
$graphics.Dispose()

$cropped.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

$cropped.Dispose()
$result.Dispose()
$bitmap.Dispose()
