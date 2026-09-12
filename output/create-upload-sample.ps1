Add-Type -AssemblyName System.Drawing
$bitmap = New-Object System.Drawing.Bitmap 640,240
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$font = New-Object System.Drawing.Font 'Arial',18
try {
    $graphics.Clear([System.Drawing.Color]::White)
    $graphics.DrawString("ORTHOGUIDE UPLOAD TEST`nSynthetic sample - no patient data.`nNot a medical document.", $font, [System.Drawing.Brushes]::Black, 24, 40)
    $bitmap.Save((Join-Path $PSScriptRoot 'orthoguide-upload-test.png'), [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    $font.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}
