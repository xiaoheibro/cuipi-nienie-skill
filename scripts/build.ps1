# 没有 Python 也没有 Node 时用这个（Windows 自带）。
# powershell -ExecutionPolicy Bypass -File build.ps1 -Project 作品文件夹 -Out 成品.html [-With "yangmei,orange,egg"]
param([string]$Project,[Parameter(Mandatory=$true)][string]$Out,[string]$With='')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot;$T=Join-Path $root 'template';$utf8=New-Object Text.UTF8Encoding $false
$stockAll='yangmei','orange','egg';$parts='skin','flesh','goo'
function Stop-Build($m){Write-Host "没做成：$m";exit 1}
function Read-Doc($p){[IO.File]::ReadAllText($p,[Text.Encoding]::UTF8)}
function Get-Uri($p){$b=[IO.File]::ReadAllBytes($p);if($b[0] -eq 0x89){$m='image/png'}elseif($b[0] -eq 0xFF){$m='image/jpeg'}elseif([Text.Encoding]::ASCII.GetString($b,8,4) -eq 'WEBP'){$m='image/webp'}else{Stop-Build "这个文件不是 png / jpg / webp 图片：$p"};"data:$m;base64,"+[Convert]::ToBase64String($b)}
function Get-Key($i,$p){$i+$p.Substring(0,1).ToUpper()+$p.Substring(1)}
$stock=@($With -split '[,， ]+'|Where-Object{$_});foreach($s in $stock){if($stockAll -notcontains $s){Stop-Build "没有这款现成的：$s"}}
if(-not $Project -and $stock.Count -eq 0){Stop-Build '要给 -Project 作品文件夹，或者 -With 现成款'}
$assets=New-Object Collections.Specialized.OrderedDictionary;$prep=@();$mine=@();$src='window.ITEMS={};'
if($Project){
  $Project=(Resolve-Path -LiteralPath $Project).Path;$cfg=Join-Path $Project 'items.js';$d=Join-Path $Project 'images'
  if(-not(Test-Path -LiteralPath $cfg)){Stop-Build "缺少 $cfg"};if(-not(Test-Path -LiteralPath $d)){Stop-Build "缺少图片文件夹 $d"}
  $src=Read-Doc $cfg;$files=@{};Get-ChildItem -LiteralPath $d -File|Where-Object{$_.Extension -match '^\.(png|jpe?g|webp)$'}|ForEach-Object{$files[$_.BaseName]=$_.FullName}
  $want=@([regex]::Matches($src,'([A-Za-z_]\w*)\s*:\s*\{\s*(?://[^\n]*\s*)*name\s*:')|ForEach-Object{$_.Groups[1].Value});if($want.Count -eq 0){Stop-Build 'items.js 里没找到款式。每款第一项要写 name'}
  foreach($i in $want){foreach($p in $parts){
    $f=$files["${i}_$p"];if(-not $f){Stop-Build "还缺图：${i}_$p（放进 $d，png 或 jpg）"}
    $j=Join-Path ([IO.Path]::GetTempPath()) ("nienie_"+[guid]::NewGuid().ToString('N')+'.jpg');$use=$f
    try{& (Join-Path $PSScriptRoot 'shrink.ps1') $f $j;if(Test-Path $j){$use=$j}}catch{}
    $k=Get-Key $i $p;$assets[$k]=Get-Uri $use;$prep+=$k;if(Test-Path $j){Remove-Item $j}}
    $mine+=$i}
}
foreach($i in $stock){foreach($p in $parts){$k=Get-Key $i $p;if(-not $assets.Contains($k)){$assets[$k]=Get-Uri (Join-Path $T "images/${i}_$p.jpg")}}}
foreach($n in 'desk','bag'){$assets[$n]=Get-Uri (Join-Path $T "images/$n.jpg")}
function Get-Js($n){Read-Doc (Join-Path $T "js/$n.js")}
$aj='{'+((@($assets.Keys)|ForEach-Object{'"'+$_+'":"'+$assets[$_]+'"'}) -join ',')+'}';$pj='['+((@($prep)|ForEach-Object{'"'+$_+'"'}) -join ',')+']';$sj='['+((@($stock)|ForEach-Object{'"'+$_+'"'}) -join ',')+']'
$merge="(function(){var o={},m=window.__mine,s=window.ITEMS;for(var k in m)o[k]=m[k];$sj.forEach(function(k){if(!o[k])o[k]=s[k]});window.ITEMS=o;document.title='脆皮捏捏乐 · '+Object.keys(o).map(function(k){return o[k].name}).join('、')})();"
$blocks=@("window.ASSETS=$aj;window.PREP=$pj;",(Get-Js 'sounds'),$src,'window.__mine=window.ITEMS;',(Get-Js 'items'),$merge)+@('sim','bag','render','prep','sound','main'|ForEach-Object{Get-Js $_})
$sb=New-Object Text.StringBuilder;foreach($b in $blocks){[void]$sb.Append('<script>').Append($b.Replace('</script','<\/script')).Append("</script>`n")}
$html=(Read-Doc (Join-Path $T 'index.html')).Replace('<!--SCRIPTS-->',$sb.ToString())
$full=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Out);$dir=Split-Path -Parent $full;if(-not(Test-Path -LiteralPath $dir)){[void](New-Item -ItemType Directory -Path $dir)}
[IO.File]::WriteAllText($full,$html,$utf8);Write-Host ("做好了：{0}（{1:N1} MB，款式：{2}）" -f $full,((Get-Item -LiteralPath $full).Length/1e6),(($mine+$stock) -join '、'))
