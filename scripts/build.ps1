param([string]$Project,[string]$Image,[string]$Name,[string]$Id='toy',[string]$Feel='syrup',[string]$With='', [Parameter(Mandatory=$true)][string]$Out,[string]$Target='web')
$ErrorActionPreference='Stop'
$Out=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Out)
if($Project){$Project=(Resolve-Path -LiteralPath $Project).Path}
if($Image){$Image=(Resolve-Path -LiteralPath $Image).Path}
$T=Join-Path (Split-Path -Parent $PSScriptRoot) 'template'
function Read-SweetText([string]$file){[IO.File]::ReadAllText($file)}
function Read-SweetImage([string]$file){
 $d=[IO.File]::ReadAllBytes($file)
 if($d[0] -eq 255 -and $d[1] -eq 216){$mime='jpeg'}elseif($d[0] -eq 137){$mime='png'}elseif([Text.Encoding]::ASCII.GetString($d,8,4) -eq 'WEBP'){$mime='webp'}else{throw "图片打不开 $file"}
 return "data:image/$mime;base64,"+[Convert]::ToBase64String($d)
}
function ConvertTo-SweetScript([string]$code){return '<script>'+($code -replace '</script','<\/script')+'</script>'}
if($Target -ne 'web'){
 $py=Get-Command python -ErrorAction SilentlyContinue
 if(!$py){throw '平台包需要现有 Python 3'}
 $options=@('--out',$Out,'--target',$Target)
 if($Project){$options+=@('--project',$Project)}
 if($With){$options+=@('--with',$With)}
 if($Image){$options+=@('--image',$Image,'--feel',$Feel,'--id',$Id);if($Name){$options+=@('--name',$Name)}}
 & $py.Source "$PSScriptRoot/build.py" @options
 exit $LASTEXITCODE
}
if($Out -notmatch '\.html?$'){throw '请给 .html 路径'}
$pics=@{};$sounds=@{};$mine=@();$code=@('window.ITEMS={};window.STOCK={};window.RECIPE=null;')
foreach($k in 'desk','bag','neutral'){$pics[$k]=Read-SweetImage "$T/images/$k.jpg"}
$rows=@()
if($Image){
 if($Project){throw '作品目录和单图二选一'}
 if(!$Name){$Name=[IO.Path]::GetFileNameWithoutExtension($Image)}
 $rows=@(@{name=$Name;id=$Id;feel=$Feel});$pics[$Id+'_skin']=Read-SweetImage $Image
}
if($Project){
 foreach($f in Get-ChildItem -LiteralPath "$Project/images" -File){
  if($f.Name -match '^[A-Za-z_]\w*_(skin|flesh|goo)\.(png|jpe?g|webp)$'){
   if($pics.ContainsKey($f.BaseName)){throw "重复图片 $($f.BaseName)"}
   $pics[$f.BaseName]=Read-SweetImage $f.FullName
  }
 }
 if(Test-Path -LiteralPath "$Project/recipe.json"){$rows=@((Read-SweetText "$Project/recipe.json"|ConvertFrom-Json))}
 else{
  $legacy=Read-SweetText "$Project/items.js";$code+=$legacy
  foreach($m in [regex]::Matches($legacy,'([A-Za-z_]\w*)\s*:\s*\{\s*(?://[^\n]*\s*)*name\s*:')){
   $k=$m.Groups[1].Value;$mine+=$k
   foreach($p in 'skin','flesh','goo'){if(!$pics[$k+'_'+$p]){throw "缺少图片 $k $p"}}
  }
 }
}
if($rows.Count){
 foreach($row in $rows){
  $k=$row.id
  if($k -cnotmatch '^[a-z][a-z0-9_]{0,40}$' -or !$row.name -or $mine -contains $k -or !$pics[$k+'_skin']){throw "检查名字、款号和外皮图 $k"}
  $mine+=$k
 }
 $code+='window.RECIPE='+(ConvertTo-Json -InputObject $rows -Depth 15 -Compress)+';'
}
foreach($k in ($With -split '[,，\s]+'|Where-Object {$_})){
 if($mine -contains $k){continue}
 if($k -cnotmatch '^[a-z]+$' -or !(Test-Path -LiteralPath "$T/stock/$k.js")){throw "没有这款 $k"}
 $mine+=$k;$code+=Read-SweetText "$T/stock/$k.js"
 foreach($p in 'skin','flesh','goo'){$pics[$k+'_'+$p]=Read-SweetImage "$T/images/$($k)_$p.jpg"}
}
if(!$mine.Count){throw '请给作品目录、单图或现成款'}
foreach($f in Get-ChildItem -LiteralPath "$T/audio" -Filter '*.mp3' -File){$sounds[$f.BaseName]=[Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName))}
$code+='window.PICTURES='+(ConvertTo-Json -InputObject $pics -Compress)+';window.SAMPLE_BYTES='+(ConvertTo-Json -InputObject $sounds -Compress)+';window.inlineClip=n=>"data:audio/mpeg;base64,"+SAMPLE_BYTES[n];'
$modules=@(Get-Content -LiteralPath "$T/common.txt") + @('web') + @(Get-Content -LiteralPath "$T/browser.txt")
foreach($m in $modules){if($m){$code+=Read-SweetText "$T/js/$m.js"}}
$blocks=($code|ForEach-Object {ConvertTo-SweetScript $_}) -join [Environment]::NewLine
$html=(Read-SweetText "$T/index.html").Replace('<!--STYLE-->','<style>'+(Read-SweetText "$T/style.css")+'</style>').Replace('<!--SCRIPTS-->',$blocks)
$file=[IO.Path]::GetFullPath($Out)
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))|Out-Null
[IO.File]::WriteAllText($file,$html,[Text.UTF8Encoding]::new($false))
Write-Output "已生成离线网页 $file"
