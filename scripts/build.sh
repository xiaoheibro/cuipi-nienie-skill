#!/bin/sh
# POSIX sh，无 Python、Node 时也能生成离线网页。
set -eu
T=$(cd "$(dirname "$0")/../template" && pwd)
DIR=$(cd "$(dirname "$0")" && pwd)
project='' image='' name='' id=toy feel=syrup stock='' out='' target=web
fail(){ echo "没做成 $*" >&2; exit 1; }
while [ "$#" -gt 0 ]; do
 [ "$#" -ge 2 ] || fail '参数缺值'
 case "$1" in
 --project) project=$2;; --image) image=$2;; --name) name=$2;; --id) id=$2;;
 --feel) feel=$2;; --with) stock=$2;; --out) out=$2;; --target) target=$2;; *) fail "参数不认识 $1";;
 esac
 shift 2
done
[ -n "$out" ] || fail '缺少 --out'
if [ "$target" != web ];then
 py=$(command -v python3 || command -v python || true);[ -n "$py" ] || fail '平台包需要现有 Python 3'
 set -- --out "$out" --target "$target" --with "$stock"
 if [ -n "$project" ];then set -- "$@" --project "$project";fi
 if [ -n "$image" ];then set -- "$@" --image "$image" --name "$name" --feel "$feel" --id "$id";fi
 exec "$py" "$DIR/build.py" "$@"
fi
case "$out" in *.html|*.htm) ;; *) fail '请给 .html 路径';; esac
tmp=$(mktemp -d)
trap 'rm -f "$tmp/index" "$tmp/pre" "$tmp/stock"; rmdir "$tmp"' EXIT
tab="$tmp/index"
quote(){ printf %s "$1" | sed 's/\\/\\\\/g;s/"/\\"/g;s#</script#<\\/script#g'; }
asset(){
 file=$2;[ -f "$file" ] || fail "缺少 $file"
 case "$(head -c 4 "$file"|od -An -tx1|tr -d ' \n\r')" in
  89504e47) mime=png;; ffd8*) mime=jpeg;; 52494646) mime=webp;; *) fail "损坏的图 $file";;
 esac
 printf 'window.PICTURES["%s"]="data:image/%s;base64,' "$1" "$mime"
 base64 < "$file"|tr -d '\r\n'
 printf '";\n'
}
safe(){ printf %s "$1" |grep -Eq '^[a-z][a-z0-9_]{0,40}$' || fail '款号不合法'; }
[ -n "$project$image$stock" ] || fail '缺少作品目录、单图或现成款'
{
 sed '/<!--STYLE-->/,$d' "$T/index.html"
 printf '<style>\n';cat "$T/style.css";printf '</style>\n'
 sed -n '/<!--STYLE-->/,/<!--SCRIPTS-->/{/<!--STYLE-->/d;/<!--SCRIPTS-->/d;p;}' "$T/index.html"
 printf '<script>window.ITEMS={};window.STOCK={};window.RECIPE=null;window.PICTURES={};window.SAMPLE_BYTES={};\n'
 for key in desk bag neutral;do asset "$key" "$T/images/$key.jpg";done
 if [ -n "$image" ];then
  [ -z "$project" ] || fail '目录和单图二选一'
  safe "$id";safe "$feel";[ -n "$name" ] || name=$(basename "$image")
  printf 'window.RECIPE=[{"name":"%s","id":"%s","feel":"%s"}];\n' "$(quote "$name")" "$id" "$feel"
  asset "${id}_skin" "$image"
 fi
 if [ -n "$project" ];then
  [ -d "$project/images" ] || fail '缺少 images'
  if [ -f "$project/recipe.json" ];then
   printf 'window.RECIPE=';sed 's#</script#<\\/script#g' "$project/recipe.json";printf ';\n'
  else
   [ -f "$project/items.js" ] || fail '缺少 recipe.json 或 items.js'
   sed 's#</script#<\\/script#g' "$project/items.js";printf ';\n'
  fi
  count=0
  for f in "$project"/images/*;do
   [ -f "$f" ] || continue
   file=$(basename "$f");key=${file%.*}
   printf %s "$key"|grep -Eq '^[a-zA-Z_][a-zA-Z0-9_]*_(skin|flesh|goo)$' || continue
   case "$key" in *_skin) count=$((count+1));;esac
   asset "$key" "$f"
  done
  [ "$count" -gt 0 ] || fail '缺少外皮图'
 fi
 # 仅允许字典内的英文库存名。
 stock=$(printf %s "$stock"|sed 's/，/ /g;s/,/ /g')
 set -f
 for s in $stock;do
  safe "$s";[ -f "$T/stock/$s.js" ]||fail "没有现成款 $s"
  cat "$T/stock/$s.js"
  printf 'if(!window.PICTURES["%s_skin"]){\n' "$s"
  for k in skin flesh goo;do asset "${s}_$k" "$T/images/${s}_$k.jpg";done
  printf '}\n'
 done
 set +f
 for f in "$T"/audio/*.mp3;do
  printf 'window.SAMPLE_BYTES["%s"]="' "$(basename "$f" .mp3)"
  base64 < "$f"|tr -d '\r\n';printf '";\n'
 done
 printf 'window.inlineClip=n=>"data:audio/mpeg;base64,"+SAMPLE_BYTES[n];\n</script>\n'
 for mod in $(tr -d '\r' < "$T/common.txt") web $(tr -d '\r' < "$T/browser.txt");do
  printf '<script>\n';sed 's#</script#<\\/script#g' "$T/js/$mod.js";printf '\n</script>\n'
 done
 printf '</body></html>\n'
} > "$tab"
mkdir -p "$(dirname "$out")"
cp "$tab" "$out"
echo "已生成离线网页 $out"
