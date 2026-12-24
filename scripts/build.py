#!/usr/bin/env python3
# 把图片和参数合成一个能双击打开的 html。只用 Python 自带的库。
# 做新款：  python build.py --project 作品文件夹 --out 成品.html [--with yangmei,orange,egg]
# 只要现成的：python build.py --with yangmei --out 成品.html
import argparse, base64, json, os, re, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = os.path.join(ROOT, 'template')
STOCK = ['yangmei', 'orange', 'egg']; PARTS = ['skin', 'flesh', 'goo']; EXT = ('.png', '.jpg', '.jpeg', '.webp')
for s in (sys.stdout, sys.stderr):
    try: s.reconfigure(encoding='utf-8')
    except Exception: pass
def die(m): sys.exit('没做成：' + m)
def text(p):
    with open(p, encoding='utf-8-sig') as f: return f.read()
def uri(p):
    with open(p, 'rb') as f: b = f.read()
    mime = 'image/png' if b[:4] == b'\x89PNG' else 'image/jpeg' if b[:2] == b'\xff\xd8' else 'image/webp' if b[8:12] == b'WEBP' else None
    if not mime: die('这个文件不是 png / jpg / webp 图片：' + p)
    return 'data:%s;base64,%s' % (mime, base64.b64encode(b).decode())
def small(p, tmp):  # 压小一点：有什么用什么，都没有就用原图
    out = os.path.join(tmp, os.path.splitext(os.path.basename(p))[0] + '.jpg')
    try:
        from PIL import Image
        im = Image.open(p)
        if im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getchannel('A').getextrema()[0] < 250:  # 透明底：外皮垫一块对比色，内里和流心垫平均色
            im = im.convert('RGBA'); s = im.resize((64, 64)); q = list(s.getdata() if not hasattr(s, 'get_flattened_data') else s.get_flattened_data()); q = [c for c in q if c[3] > 200] or [(128, 128, 128, 255)]
            m = tuple(sum(c[i] for c in q) // len(q) for i in range(3))
            if os.path.splitext(os.path.basename(p))[0].endswith('_skin'): m = (80, 84, 90) if sum(m) > 400 else (218, 218, 218)
            b = Image.new('RGB', im.size, m); b.paste(im, mask=im.getchannel('A')); im = b
        im = im.convert('RGB'); im.thumbnail((1024, 1024)); im.save(out, quality=88); return out
    except Exception: pass
    try:
        if sys.platform == 'darwin':
            subprocess.run(['sips', '-Z', '1024', '-s', 'format', 'jpeg', '-s', 'formatOptions', '88', p, '--out', out], check=True, capture_output=True)
        elif os.name == 'nt':
            subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(ROOT, 'scripts', 'shrink.ps1'), p, out], check=True, capture_output=True)
        else: return p
        if os.path.getsize(out) > 1000: return out
    except Exception: pass
    return p
a = argparse.ArgumentParser(); a.add_argument('--project'); a.add_argument('--out', required=True); a.add_argument('--with', dest='stock', default='')
a = a.parse_args(); stock = [s for s in re.split('[,， ]+', a.stock) if s]
for s in stock:
    if s not in STOCK: die('没有这款现成的：%s（只有 %s）' % (s, '、'.join(STOCK)))
if not a.project and not stock: die('要给 --project 作品文件夹，或者 --with 现成款')
assets, prep, mine, src = {}, [], [], 'window.ITEMS={};'
with tempfile.TemporaryDirectory() as tmp:
    if a.project:
        cfg = os.path.join(a.project, 'items.js'); d = os.path.join(a.project, 'images')
        if not os.path.isfile(cfg): die('缺少 ' + cfg)
        if not os.path.isdir(d): die('缺少图片文件夹 ' + d)
        src = text(cfg); files = {os.path.splitext(f)[0]: os.path.join(d, f) for f in os.listdir(d) if f.lower().endswith(EXT)}
        mine = sorted({k[:-5] for k in files if k.endswith('_skin')}); want = re.findall(r'([A-Za-z_]\w*)\s*:\s*\{\s*(?://[^\n]*\s*)*name\s*:', src)
        if not want: die('items.js 里没找到款式。每款第一项要写 name')
        for i in want:
            miss = [p for p in PARTS if '%s_%s' % (i, p) not in files]
            if miss: die('%s 还缺图：%s（放进 %s，png 或 jpg）' % (i, '、'.join('%s_%s' % (i, p) for p in miss), d))
        for i in mine:
            if i not in want: die('有 %s 的图，但 items.js 里没有 %s 这一款' % (i, i))
            for p in PARTS:
                k = i + p.capitalize(); assets[k] = uri(small(files['%s_%s' % (i, p)], tmp)); prep.append(k)
    for i in stock:
        for p in PARTS: assets.setdefault(i + p.capitalize(), uri(os.path.join(T, 'images', '%s_%s.jpg' % (i, p))))
for n in ('desk', 'bag'): assets[n] = uri(os.path.join(T, 'images', n + '.jpg'))
js = lambda n: text(os.path.join(T, 'js', n + '.js'))
merge = "(function(){var o={},m=window.__mine,s=window.ITEMS;for(var k in m)o[k]=m[k];%s.forEach(function(k){if(!o[k])o[k]=s[k]});window.ITEMS=o;document.title='脆皮捏捏乐 · '+Object.keys(o).map(function(k){return o[k].name}).join('、')})();" % json.dumps(stock)
blocks = ['window.ASSETS=%s;window.PREP=%s;' % (json.dumps(assets), json.dumps(prep)), js('sounds'), src, 'window.__mine=window.ITEMS;', js('items'), merge] + [js(n) for n in ('sim', 'bag', 'render', 'prep', 'sound', 'main')]
html = text(os.path.join(T, 'index.html')).replace('<!--SCRIPTS-->', '\n'.join('<script>%s</script>' % b.replace('</script', '<\\/script') for b in blocks))
out = os.path.abspath(a.out); os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, 'w', encoding='utf-8', newline='\n') as f: f.write(html)
print('做好了：%s（%.1f MB，款式：%s）' % (out, len(html.encode()) / 1e6, '、'.join(mine + stock)))
