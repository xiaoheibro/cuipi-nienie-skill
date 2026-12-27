#!/usr/bin/env python3
"""把一份配方装成离线网页，或独立输出小红书目录和 ZIP、抖音小站待验证工程。只用 Python 标准库。"""
import argparse, base64, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
T=Path(__file__).resolve().parents[1]/'template'
for stream in (sys.stdout,sys.stderr):
    try:stream.reconfigure(encoding='utf-8')
    except Exception:pass
def fail(s):raise SystemExit('没做成：'+str(s))
def text(p):return p.read_text('utf-8-sig')
def js(x):return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
def b64(p):return base64.b64encode(p.read_bytes()).decode()
def identifier(s):
    if not isinstance(s,str) or not re.fullmatch('[a-z][a-z0-9_]{0,40}',s) or s in ['constructor','prototype']:fail('款号请用小写英文开头，仅含英文、数字、下划线')
def validate(rows,pics):
    seen=set()
    if not rows:fail('配方为空')
    for row in rows:
        if not isinstance(row,dict):fail('recipe.json 要写一款或一组配方')
        i=row.get('id');identifier(i)
        if i in seen:fail('重复款号 '+i)
        seen.add(i)
        if not isinstance(row.get('name'),str) or not row['name'].strip():fail(i+' 缺少名字 name')
        h=row.get('feel','syrup')
        if h not in 'syrup snow mochi chip chocolate glow plush paste skin foil soda glass fruit cream bag slush'.split():fail(i+' 的 feel 不认识，请看材料表')
        if i+'_skin' not in pics:fail('缺少 images/'+i+'_skin.png 或 jpg')
        for key in ['color','middle','pearlColor']:
            if key in row and not re.fullmatch('#[0-9a-fA-F]{6}',str(row[key])):fail(i+' 的 '+key+' 应写成 # 加六位颜色')
        for key,lo,hi in [('count',1,12),('beads',0,12),('layers',2,3),('halfLife',.22,3.5),('charge',120,900),('chunk',.65,1.8),('amount',10,780),('viscosity',.45,3),('pitch',.7,1.35),('strength',.45,2.2)]:
            if key in row and (type(row[key]) not in [float,int] or not lo<=row[key]<=hi or key in ['count','beads','layers'] and type(row[key])!=int):fail(f'{i} 的 {key} 需要在 {lo}–{hi} 之间')
        if 'count' in row and h not in ('bag','slush'):fail(i+' 的 count 只用于 bag 或 slush')
        if 'variants' in row and row['variants'] not in (1,4):fail(i+' 的 variants 只能用 1 或 4')
        if row.get('beads',0) and h not in ('syrup','snow','mochi','chocolate','glow','paste','glass'):fail(i+' 的手感不能加爆珠')
        if h in ('plush','chip') and any(k in row for k in ['amount','viscosity','layers']):fail(i+' 是无壳或干片，不能加流心或多层')
        if 'sound' in row and row['sound'] not in ('sugar','e','o','wax','flaky'):fail(i+' 的 sound 请看材料表')
    return seen
def image_kind(p):
    with p.open('rb') as f:x=f.read(12)
    if x.startswith(b'\x89PNG'):return 'png'
    if x.startswith(b'\xff\xd8'):return 'jpeg'
    if x[:4]==b'RIFF' and x[8:12]==b'WEBP':return 'webp'
    fail('图片无法识别 '+p.name)
def inputs(args):
    stock=list(dict.fromkeys(k for k in re.split(r'[,，\s]+',args.stock) if k))
    pics={k:T/'images'/(k+'.jpg') for k in ['desk','bag','neutral']}
    code=['window.ITEMS={};window.STOCK={};window.RECIPE=null;']
    rows=None;owned=set()
    if args.image:
        if args.project:fail('单图和作品文件夹二选一')
        identifier(args.id)
        rows=[dict(id=args.id,name=args.name or args.image.stem,feel=args.feel)]
        pics[args.id+'_skin']=args.image
    if args.project:
        path=args.project;new=path/'recipe.json';old=path/'items.js';art=path/'images'
        if not art.is_dir():fail('缺少 '+str(art))
        for p in sorted(art.iterdir()):
            if p.is_file() and p.suffix.lower() in ('.jpg','.jpeg','.png','.webp') and re.fullmatch(r'[A-Za-z_]\w*_(skin|flesh|goo)',p.stem):
                if p.stem in pics:fail('同一张图出现两次 '+p.stem)
                pics[p.stem]=p
        if new.is_file():
            rows=json.loads(text(new))
            if isinstance(rows,dict):rows=[rows]
            if not isinstance(rows,list):fail('recipe.json 应是一款或数组')
        elif old.is_file():
            data=text(old)
            if re.search('</script',data,re.I):fail('items.js 不能含网页结束标签')
            code.append(data)
            owned=set(re.findall(r'([A-Za-z_]\w*)\s*:\s*\{\s*(?://[^\n]*\s*)*name\s*:',data))
            if not owned:fail('旧 items.js 每款的首项须为 name')
            for i in owned:
                for k in ('skin','flesh','goo'):
                    if i+'_'+k not in pics:fail('缺少 '+i+'_'+k+' 图片')
        else:fail('缺少 recipe.json 或旧版 items.js')
    if rows is not None:
        owned=validate(rows,pics)
        code.append('window.RECIPE='+js(rows)+';')
    if not owned and not stock:fail('请给 --image、--project 或 --with')
    pics={k:p for k,p in pics.items() if k in ('desk','bag','neutral') or k.rsplit('_',1)[0] in owned}
    for i in stock:
        identifier(i);p=T/'stock'/(i+'.js')
        if not p.is_file():fail('没有现成款 '+i)
        if i in owned:continue
        code.append(text(p))
        for role in ('skin','flesh','goo'):
            k=i+'_'+role;pics[k]=T/'images'/(k+'.jpg')
    for p in pics.values():
        if not p.is_file():fail('缺少 '+str(p))
        if image_kind(p)=='webp' and args.target=='douyin':fail('小站工程请用 PNG 或 JPG 替换 '+p.name)
    return pics,'\n'.join(code),{item['id']:item.get('feel','syrup') for item in rows or []}
def pack(args):
    with tempfile.TemporaryDirectory() as tmp:
        assemble(args,Path(tmp))
def assemble(args,tmp):
    pics,data,kinds=inputs(args)
    # 保留原图。仅在已有 FFmpeg 且输入为不透明 RGB 图时压缩大图。
    ff=shutil.which('ffmpeg')
    for key,p in list(pics.items()):
        if not ff or p.stat().st_size<440000 or p.parent==T/'images':continue
        with p.open('rb') as f:head=f.read(32)
        if not (head[:2]==b'\xff\xd8' or head[:4]==b'\x89PNG' and len(head)>25 and head[25]==2):continue
        result=tmp/(key+'.jpg')
        cmd=[ff,'-nostdin','-loglevel','error','-i',str(p.resolve()),'-frames:v','1','-vf','scale=1024:1024:force_original_aspect_ratio=decrease','-q:v','3',str(result)]
        try:
            subprocess.run(cmd,check=True,timeout=22,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            if 500<result.stat().st_size<p.stat().st_size:pics[key]=result
        except (OSError,subprocess.SubprocessError):pass
    if args.target!='web' or args.bake:
        sys.dont_write_bytecode=True
        from prepare import prepare
        kinds.update({k:'syrup' for k in ('croissant','bear') if k+'_skin' in pics and not args.project})
        data+='\nwindow.PREPARED='+js(prepare(T,pics,kinds,tmp))+';'
    html=text(T/'index.html');css=text(T/'style.css')
    audio=sorted((T/'audio').glob('*.mp3'))
    common=text(T/'common.txt').split();browser=text(T/'browser.txt').split()
    out=args.out.resolve()
    if T.parent in [out,*out.parents]:fail('作品请放在安装目录之外')
    out.parent.mkdir(parents=True,exist_ok=True)
    web=args.target=='web'
    import_paths={}
    binaries={}
    for k,p in pics.items():
        kind=image_kind(p)
        if web:import_paths[k]='data:image/'+kind+';base64,'+b64(p)
        else:
            key='images/'+k+('.jpg' if kind=='jpeg' else '.'+kind)
            import_paths[k]=key;binaries[key]=p
    data+='\nwindow.PICTURES='+js(import_paths)+';\n'
    if args.target!='douyin':
        data+='window.SAMPLE_BYTES='+js({p.stem:b64(p) for p in audio})+';\n'
    if web:data+="window.inlineClip=function(n){return 'data:audio/mpeg;base64,'+SAMPLE_BYTES[n]};\n"
    scripts=['project']+common+([] if args.target=='douyin' else [args.target]+browser)
    contents={'js/'+n+'.js':(data if n=='project' else text(T/'js'/(n+'.js'))) for n in scripts}
    if web:
        if out.suffix.lower() not in ['.html','.htm']:fail('网页输出请用 .html')
        tags='\n'.join('<script>'+s.replace('</script','<\\/script')+'</script>' for s in contents.values())
        out.write_text(html.replace('<!--STYLE-->','<style>'+css+'</style>').replace('<!--SCRIPTS-->',tags),'utf8')
        print('已生成离线网页',out,out.stat().st_size,'字节');return
    for p in audio:binaries['audio/'+p.name]=p
    if args.target=='xhs':
        if out.suffix.lower()!='.zip':fail('小红书输出请用 .zip')
        tags='\n'.join('<script defer src="'+k+'"></script>' for k in contents)
        contents['index.html']=html.replace('<!--STYLE-->','<link rel="stylesheet" href="style.css">').replace('<!--SCRIPTS-->',tags)
        contents['style.css']=css
        if len(contents)+len(binaries)>200:fail('超过建议控制的 200 个文件，请分成多组')
        if re.search(r'<script(?! defer src=)|(?:^|\W)(?:localStorage|sessionStorage|indexedDB|eval)\b|https?://|data:(?:audio|image)',contents['index.html']+'\n'+'\n'.join(contents.values()),re.I):fail('小红书包里有内联、网络或浏览器存储引用')
        with tempfile.TemporaryDirectory(dir=out.parent) as temp:
            z=Path(temp)/'build.zip'
            with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as dest:
                for k,v in contents.items():dest.writestr(k,v.encode())
                for k,v in binaries.items():dest.write(v,k)
            with zipfile.ZipFile(z) as f:
                if f.testzip() or z.stat().st_size>10*1024**2 or sum(i.file_size for i in f.infolist())>30*1024**2:fail('压缩包损坏或超出体积要求，请先压图')
            os.replace(z,out)
        print('已生成小红书候选包',out,out.stat().st_size,'字节',len(contents)+len(binaries),'个文件。需先审计、模拟器与真机检查。')
        if out.stat().st_size>2*1024**2:print('提示：超过 2 MiB 建议体积')
        return
    # 只提供原创入口，官方 SDK 由已安装的 CLI 在用户指定的新空目录本地生成。
    cli=shutil.which('douyin-interact-bridge-cli')
    if not cli:fail('未找到抖音小站CLI。先交网页，获得用户同意并具备工具和资格后再试。')
    if out.exists() and any(out.iterdir()):fail('小站输出请选择空目录')
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        src=Path(temp)/'seed'
        subprocess.run([cli,'template',str(src),'--engine','canvas','--name','糖心捏捏','--json'],check=True)
        out.mkdir(exist_ok=True)
        for k in ['index.html','douyin-interact-bridge-sdk.js']:shutil.copyfile(src/k,out/k)
    for k,v in binaries.items():
        path=out/k;path.parent.mkdir(exist_ok=True);shutil.copyfile(v,path)
    for k,v in contents.items():
        path=out/k;path.parent.mkdir(exist_ok=True);path.write_text(v,'utf8')
    for p in (T/'douyin').rglob('*'):
        if p.is_file():
            path=out/p.relative_to(T/'douyin');path.parent.mkdir(exist_ok=True)
            header=''.join("import './"+k+"';\n" for k in contents) if p.name=='main.js' else ''
            path.write_text(header+text(p),'utf8')
    for cmd in ('check','pack'):
        subprocess.run([cli,cmd,str(out),'--json'],check=True)
    print('仅生成待验证的小站试验工程。官方预览、真机和发布未验证。')
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--project',type=Path);a.add_argument('--image',type=Path);a.add_argument('--name')
    a.add_argument('--feel',default='syrup');a.add_argument('--id',default='toy')
    a.add_argument('--with',dest='stock',default='');a.add_argument('--out',type=Path,required=True)
    a.add_argument('--bake',action='store_true')
    a.add_argument('--target',choices=['web','xhs','douyin'],default='web')
    try:pack(a.parse_args())
    except (OSError,ValueError,subprocess.CalledProcessError) as e:fail(e)
