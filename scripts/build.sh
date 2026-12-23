#!/bin/sh
# 没有 Python 也没有 Node 时用这个（Mac / Linux 自带的 sh）。
# sh build.sh --project 作品文件夹 --out 成品.html [--with "yangmei orange egg"]
set -eu
ROOT=$(cd "$(dirname "$0")/.." && pwd); T="$ROOT/template"; PROJECT=; OUT=; WITH=
while [ $# -gt 1 ]; do case "$1" in --project) PROJECT=$2;; --out) OUT=$2;; --with) WITH=$(echo "$2" | tr ',' ' ');; esac; shift 2; done
die(){ echo "没做成：$1" >&2; exit 1; }
[ -n "$OUT" ] || die "要给 --out 成品.html"; [ -n "$PROJECT$WITH" ] || die "要给 --project 作品文件夹，或者 --with 现成款"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; H="$TMP/out.html"
cap(){ case $1 in skin) echo Skin;; flesh) echo Flesh;; goo) echo Goo;; esac; }
uri(){ case $(head -c 4 "$1" | od -An -tx1 | tr -d ' \n') in 89504e47) m=image/png;; ffd8*) m=image/jpeg;; 52494646) m=image/webp;; *) die "这个文件不是 png / jpg / webp 图片：$1";; esac; printf '"data:%s;base64,' "$m"; base64 < "$1" | tr -d '\n\r'; printf '"'; }
js(){ printf '<script>'; sed 's#</script#<\\/script#g' "$1"; printf '</script>\n'; }
sed '/<!--SCRIPTS-->/,$d' "$T/index.html" > "$H"; IDS=; PREP=; SEP=
printf '<script>window.ASSETS={' >> "$H"
if [ -n "$PROJECT" ]; then
  [ -f "$PROJECT/items.js" ] || die "缺少 $PROJECT/items.js"; [ -d "$PROJECT/images" ] || die "缺少图片文件夹 $PROJECT/images"
  for f in "$PROJECT"/images/*_skin.*; do [ -f "$f" ] || die "images 里没有 名字_skin 这张图"; b=$(basename "$f"); i=${b%_skin.*}; grep -Eq "(^|[^A-Za-z0-9_])$i *: *\{" "$PROJECT/items.js" || die "items.js 里没有 $i 这一款"; IDS="$IDS $i"
    for p in skin flesh goo; do g=; for e in png jpg jpeg webp PNG JPG JPEG WEBP; do [ -f "$PROJECT/images/${i}_$p.$e" ] && g="$PROJECT/images/${i}_$p.$e" && break; done; [ -n "$g" ] || die "还缺图：${i}_$p"
      if command -v sips >/dev/null 2>&1 && sips -Z 1024 -s format jpeg -s formatOptions 88 "$g" --out "$TMP/s.jpg" >/dev/null 2>&1; then g="$TMP/s.jpg"; fi
      k="$i$(cap $p)"; { printf '%s"%s":' "$SEP" "$k"; uri "$g"; } >> "$H"; SEP=,; PREP="$PREP${PREP:+,}\"$k\""; done; done
fi
S=; for i in $WITH; do [ -f "$T/images/${i}_skin.jpg" ] || die "没有这款现成的：$i"; S="$S${S:+,}\"$i\""; case " $IDS " in *" $i "*) continue;; esac; for p in skin flesh goo; do { printf '%s"%s":' "$SEP" "$i$(cap $p)"; uri "$T/images/${i}_$p.jpg"; } >> "$H"; SEP=,; done; done
for n in desk bag; do { printf ',"%s":' $n; uri "$T/images/$n.jpg"; } >> "$H"; done
printf '};window.PREP=[%s];</script>\n' "$PREP" >> "$H"; js "$T/js/sounds.js" >> "$H"
if [ -n "$PROJECT" ]; then js "$PROJECT/items.js" >> "$H"; else printf '<script>window.ITEMS={};</script>\n' >> "$H"; fi
printf '<script>window.__mine=window.ITEMS;</script>\n' >> "$H"; js "$T/js/items.js" >> "$H"
printf "<script>(function(){var o={},m=window.__mine,s=window.ITEMS;for(var k in m)o[k]=m[k];[%s].forEach(function(k){if(!o[k])o[k]=s[k]});window.ITEMS=o;document.title='脆皮捏捏乐 · '+Object.keys(o).map(function(k){return o[k].name}).join('、')})();</script>\n" "$S" >> "$H"
for n in sim bag render prep sound main; do js "$T/js/$n.js" >> "$H"; done
printf '</body></html>\n' >> "$H"; mkdir -p "$(dirname "$OUT")"; cp "$H" "$OUT"; echo "做好了：$OUT（$(($(wc -c < "$OUT")/1000)) KB，款式：$IDS $WITH）"
