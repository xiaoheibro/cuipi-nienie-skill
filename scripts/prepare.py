"""只在已有无界面 Chromium 和 Playwright 时提前计算新图轮廓；没有就由网页自己算。"""
import base64,sys
def prepare(t,pics,rows,tmp):
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:return {}
    result={}
    if not rows:return result
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True)
            try:
                p=b.new_page(offline=True)
                # 仅把图片交给包内抠图函数。浏览器没有联网能力，不执行作品目录里的 JS。
                p.evaluate('window.SIMC={GS:192,SR:1.15};window.ITEMS={};window.PICTURES={};')
                p.add_script_tag(content=(t/'js/assets.js').read_text('utf8'))
                for i,h in rows.items():
                    if h in ('bag','slush'):continue
                    f=pics[i+'_skin'];mime='png' if f.suffix.lower()=='.png' else 'webp' if f.suffix.lower()=='.webp' else 'jpeg'
                    data='data:image/'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode()
                    obj=p.evaluate("""async ([id,data,feel])=>{
                     ITEMS[id]={name:id,shape:{from:'image',flat:['glass','chocolate','chip'].includes(feel)?.86:.49,relief:['foil','chip','chocolate','glass'].includes(feel)?.08:feel==='plush'?.20:.35},shell:{},flesh:{}};
                     PICTURES[id+'_skin']=data;
                     await loadItem(id);
                     const mesh=SHAPES[id],buf=new Uint8Array(192*192*3);
                     for(let i=0;i<mesh.d.length;i++){
                       let v=Math.min(65535,Math.round(Math.max(0,mesh.u[i])*43690));
                       buf[3*i]=v>>8;buf[3*i+1]=v&255;
                       buf[3*i+2]=Math.max(0,Math.min(255,Math.round(127.5+mesh.d[i]*510)));
                     }
                     let str='';for(let i=0;i<buf.length;i+=2048)str+=String.fromCharCode(...buf.subarray(i,i+2048));
                     return [ASSETS[id+'Skin'].toDataURL('image/jpeg',.91).split(',')[1],btoa(str),mesh.area]
                    }""",[i,data,h])
                    baked=tmp/(i+'_aligned.jpg')
                    baked.write_bytes(base64.b64decode(obj[0]))
                    pics[i+'_skin']=baked
                    result[i]=obj[1:]
            finally:b.close()
    except Exception as exc:
        if '外皮图' in str(exc):raise ValueError('外皮图抠不出来，换反差纯色底并留边') from exc
        print('未完成的轮廓改在打开网页时计算。',file=sys.stderr)
    return result
