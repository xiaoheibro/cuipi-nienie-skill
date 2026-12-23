# 把图片裁成正方形、缩到 1024、存成 jpg（Windows 自带功能，给打包脚本调用）
param([string]$In,[string]$Out)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$im=[Drawing.Image]::FromFile($In)
try{
  $s=[Math]::Min($im.Width,$im.Height);$n=[Math]::Min(1024,$s)
  $bm=New-Object Drawing.Bitmap $n,$n
  $g=[Drawing.Graphics]::FromImage($bm);$g.InterpolationMode='HighQualityBicubic';$g.PixelOffsetMode='HighQuality';$g.Clear([Drawing.Color]::White)
  $g.DrawImage($im,(New-Object Drawing.Rectangle 0,0,$n,$n),[int](($im.Width-$s)/2),[int](($im.Height-$s)/2),$s,$s,[Drawing.GraphicsUnit]::Pixel)
  $c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|Where-Object{$_.MimeType -eq 'image/jpeg'}
  $p=New-Object Drawing.Imaging.EncoderParameters 1;$p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]88)
  $bm.Save($Out,$c,$p);$g.Dispose();$bm.Dispose()
}finally{$im.Dispose()}
