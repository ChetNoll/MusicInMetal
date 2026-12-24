<#
.SYNOPSIS
  Adds a new sculpture to Music in Metal from a single folder of photos,
  an optional info.txt note file, and an optional .m4a audio excerpt.

.DESCRIPTION
  Zero external tools required - uses built-in Windows PowerShell and .NET System.Drawing.
  Automatically:
    1. Creates a clean URL-safe piece ID slug.
    2. Rotates every photo upright (EXIF orientation), resizes to max 1600px JPEG,
       measures lighting warmth + brightness, and orders thumbnails smoothly.
    3. Copies an optional .m4a audio excerpt into assets/audio/<id>.m4a.
    4. Appends the new entry cleanly to data/pieces.json.

.EXAMPLE
  .\tools\add-from-folder.ps1 -Folder "D:\NewPiece\Prelude in C"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Folder,

    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$siteRoot = Split-Path -Parent $PSScriptRoot
$piecesJsonPath = Join-Path $siteRoot "data\pieces.json"
$piecesImgRoot = Join-Path $siteRoot "assets\images\pieces"
$audioRoot = Join-Path $siteRoot "assets\audio"

if (-not (Test-Path -LiteralPath $Folder)) {
    throw "Folder not found: $Folder"
}

function ConvertTo-Slug {
    param([string]$Text)
    $s = $Text.ToLowerInvariant()
    $s = $s -replace "['""]", ""
    $s = $s -replace "[^a-z0-9]+", "-"
    return $s.Trim("-")
}

# --- 1. Parse optional info.txt ---
$info = @{
    Title           = (Split-Path -Leaf (Resolve-Path -LiteralPath $Folder))
    Composer        = ""
    Subtitle        = ""
    CatalogueNumber = ""
    Status          = "available"
    Aspect          = "standard"
    ValuedAt        = ""
    Dimensions      = ""
    Materials       = "Welded mild steel"
    Year            = ""
    AudioCredit     = ""
    Venue           = ""
    City            = ""
    Address         = ""
    VenueUrl        = ""
    Featured        = "false"
    Description     = ""
}

$infoFile = Join-Path $Folder "info.txt"
if (Test-Path -LiteralPath $infoFile) {
    $lines = Get-Content -LiteralPath $infoFile -Encoding UTF8
    $inDesc = $false
    $descLines = @()
    foreach ($line in $lines) {
        if ($inDesc) {
            $descLines += $line
            continue
        }
        if ($line -match '^\s*#') { continue }
        if ($line -match '^\s*([A-Za-z]+)\s*:\s*(.*)$') {
            $key = $matches[1].Trim()
            $val = $matches[2].Trim()
            if ($key -ieq "Description") {
                $inDesc = $true
                if ($val) { $descLines += $val }
            } elseif ($info.ContainsKey($key)) {
                $info[$key] = $val
            }
        }
    }
    if ($descLines.Count -gt 0) {
        $info.Description = ($descLines -join "`n").Trim()
    }
}

$id = ConvertTo-Slug $info.Title
if (-not $id) { throw "Could not build a valid ID slug from title '$($info.Title)'." }

$status = $info.Status.ToLowerInvariant()
if ($status -notin @("available", "on-display", "past")) {
    throw "Invalid Status '$status'. Use exactly: available, on-display, or past."
}

# --- 2. Find photos inside photos/ subfolder (or directly inside Folder) ---
$photoDir = Join-Path $Folder "photos"
if (-not (Test-Path -LiteralPath $photoDir)) { $photoDir = $Folder }
$imgFiles = Get-ChildItem -LiteralPath $photoDir -File |
    Where-Object { $_.Extension -match '^\.(jpg|jpeg|png)$' } |
    Sort-Object Name

if (-not $imgFiles.Count) {
    throw "No .jpg, .jpeg, or .png images found in: $photoDir"
}

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 84L)

$rendered = @()
foreach ($f in $imgFiles) {
    $img = [System.Drawing.Image]::FromFile($f.FullName)
    try {
        $orient = 1
        if ($img.PropertyIdList -contains 0x0112) {
            $orient = [BitConverter]::ToUInt16($img.GetPropertyItem(0x0112).Value, 0)
        }
        switch ($orient) {
            2 { $img.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX) }
            3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
            4 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipX) }
            5 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipX) }
            6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
            7 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipX) }
            8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
        }
        $w = $img.Width; $h = $img.Height
        $scale = 1.0
        if ($w -gt 1600 -or $h -gt 1600) {
            $scale = if ($w -ge $h) { 1600.0 / $w } else { 1600.0 / $h }
        }
        $nw = [Math]::Max(1, [int][Math]::Round($w * $scale))
        $nh = [Math]::Max(1, [int][Math]::Round($h * $scale))
        $bmp = New-Object System.Drawing.Bitmap($nw, $nh, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.Clear([System.Drawing.Color]::White)
        $g.DrawImage($img, 0, 0, $nw, $nh)
        $g.Dispose()

        $thumb = New-Object System.Drawing.Bitmap(40, 40)
        $tg = [System.Drawing.Graphics]::FromImage($thumb)
        $tg.DrawImage($bmp, 0, 0, 40, 40)
        $tg.Dispose()
        $sumLum = 0.0; $sumWarm = 0.0
        for ($y = 0; $y -lt 40; $y++) {
            for ($x = 0; $x -lt 40; $x++) {
                $px = $thumb.GetPixel($x, $y)
                $sumLum += (0.299 * $px.R + 0.587 * $px.G + 0.114 * $px.B)
                $sumWarm += ($px.R - $px.B)
            }
        }
        $thumb.Dispose()

        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, $jpegCodec, $encoderParams)
        $bytes = $ms.ToArray()
        $ms.Dispose(); $bmp.Dispose()

        $rendered += [PSCustomObject]@{
            SourceName = $f.Name
            Bytes      = $bytes
            Lum        = [Math]::Round($sumLum / 1600.0, 1)
            IsWarm     = (($sumWarm / 1600.0) -ge 16.0)
        }
    } finally {
        $img.Dispose()
    }
}

# Keep first filename as 01.jpg; sort remainder by matching warmth group then brightness desc
$primary = $rendered[0]
$rest = @()
if ($rendered.Count -gt 1) {
    $same = $rendered[1..($rendered.Count - 1)] | Where-Object { $_.IsWarm -eq $primary.IsWarm } | Sort-Object Lum -Descending
    $other = $rendered[1..($rendered.Count - 1)] | Where-Object { $_.IsWarm -ne $primary.IsWarm } | Sort-Object Lum -Descending
    $rest = @($same) + @($other)
}
$ordered = @($primary) + @($rest)

# --- 3. Find optional audio excerpt (.m4a) ---
$audioSrc = Get-ChildItem -LiteralPath $Folder -File -Filter *.m4a | Select-Object -First 1
$audioRel = $null
if ($audioSrc) {
    $audioRel = "assets/audio/$id.m4a"
}

# --- 4. Build JSON entry ---
$locationObj = $null
if ($status -eq "on-display" -and $info.Venue) {
    $locationObj = [ordered]@{
        venue   = $info.Venue
        city    = $info.City
        address = $info.Address
        url     = $info.VenueUrl
    }
}

$imagesJson = @()
for ($i = 0; $i -lt $ordered.Count; $i++) {
    $fname = "{0:D2}.jpg" -f ($i + 1)
    $label = if ($i -eq 0) { "Main view of $($info.Title) welded mild steel score sculpture" } else { "Detail view $($i + 1) of $($info.Title)" }
    $imagesJson += [ordered]@{
        src = "assets/images/pieces/$id/$fname"
        alt = $label
    }
}

$entry = [ordered]@{
    id              = $id
    catalogueNumber = $info.CatalogueNumber
    title           = $info.Title
    composer        = $info.Composer
    subtitle        = $info.Subtitle
    status          = $status
    aspect          = if ($info.Aspect) { $info.Aspect.ToLowerInvariant() } else { "standard" }
    description     = $info.Description
    materials       = $info.Materials
    dimensions      = $info.Dimensions
    year            = $info.Year
    valuedAt        = if ($status -eq "past") { $null } else { $info.ValuedAt }
    images          = $imagesJson
    audio           = $audioRel
    audioCredit     = if ($audioRel -and $info.AudioCredit) { $info.AudioCredit } elseif ($audioRel -and $info.Composer) { "Recorded excerpt of the depicted passage ($($info.Composer))" } else { $null }
    location        = $locationObj
    featured        = ($info.Featured -imatch '^(true|yes|1)$')
}

if ($DryRun) {
    Write-Output "[DRY RUN] Would add piece '$id' with $($ordered.Count) images and audio='$audioRel'."
    $entry | ConvertTo-Json -Depth 5
    exit 0
}

# --- 5. Save assets & append to data/pieces.json ---
$dstImgDir = Join-Path $piecesImgRoot $id
New-Item -ItemType Directory -Force -Path $dstImgDir | Out-Null
for ($i = 0; $i -lt $ordered.Count; $i++) {
    $fname = "{0:D2}.jpg" -f ($i + 1)
    [System.IO.File]::WriteAllBytes((Join-Path $dstImgDir $fname), $ordered[$i].Bytes)
}

if ($audioSrc) {
    New-Item -ItemType Directory -Force -Path $audioRoot | Out-Null
    Copy-Item -LiteralPath $audioSrc.FullName -Destination (Join-Path $audioRoot "$id.m4a") -Force
}

$existing = Get-Content -LiteralPath $piecesJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
$list = New-Object System.Collections.ArrayList
foreach ($item in $existing) { [void]$list.Add($item) }
[void]$list.Add([PSCustomObject]$entry)

$jsonOut = $list | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($piecesJsonPath, $jsonOut + "`n", [System.Text.Encoding]::UTF8)

Write-Output "Added '$($info.Title)' (id: $id) with $($ordered.Count) brightness-sorted photos to data/pieces.json!"
if ($audioSrc) { Write-Output "Copied audio excerpt: $audioRel" }
Write-Output "Next: review alt text / wording in data/pieces.json and preview with: python -m http.server 8000"
