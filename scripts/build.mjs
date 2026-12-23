// 把图片和参数合成一个能双击打开的 html。只用 Node 自带的库。用法和 build.py 一样：
// node build.mjs --project 作品文件夹 --out 成品.html [--with yangmei,orange,egg]
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
const ROOT=path.dirname(path.dirname(fileURLToPath(import.meta.url))),T=path.join(ROOT,'template'),STOCK=['yangmei','orange','egg'],PARTS=['skin','flesh','goo'];
const die=m=>{console.error('没做成：'+m);process.exit(1)},text=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''),cap=s=>s[0].toUpperCase()+s.slice(1);
const uri=p=>{const b=fs.readFileSync(p),m=b.subarray(0,4).toString('latin1')==='\x89PNG'?'image/png':b[0]===0xff&&b[1]===0xd8?'image/jpeg':b.subarray(8,12).toString('latin1')==='WEBP'?'image/webp':null;if(!m)die('这个文件不是 png / jpg / webp 图片：'+p);return `data:${m};base64,${b.toString('base64')}`};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nienie-'));
const small=p=>{const out=path.join(tmp,path.parse(p).name+'.jpg');try{if(process.platform==='darwin')execFileSync('sips',['-Z','1024','-s','format','jpeg','-s','formatOptions','88',p,'--out',out],{stdio:'ignore'});else if(process.platform==='win32')execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(ROOT,'scripts','shrink.ps1'),p,out],{stdio:'ignore'});else return p;if(fs.statSync(out).size>1000)return out}catch{}return p};
const arg={};for(let i=2;i<process.argv.length;i+=2)arg[process.argv[i].replace(/^--/,'')]=process.argv[i+1];
if(!arg.out)die('要给 --out 成品.html');const stock=(arg.with||'').split(/[,， ]+/).filter(Boolean);for(const s of stock)if(!STOCK.includes(s))die(`没有这款现成的：${s}（只有 ${STOCK.join('、')}）`);
if(!arg.project&&!stock.length)die('要给 --project 作品文件夹，或者 --with 现成款');
const assets={},prep=[];let mine=[],src='window.ITEMS={};';
if(arg.project){const cfg=path.join(arg.project,'items.js'),d=path.join(arg.project,'images');if(!fs.existsSync(cfg))die('缺少 '+cfg);if(!fs.existsSync(d))die('缺少图片文件夹 '+d);src=text(cfg);
 const files={};for(const f of fs.readdirSync(d))if(/\.(png|jpe?g|webp)$/i.test(f))files[path.parse(f).name]=path.join(d,f);
 mine=Object.keys(files).filter(k=>k.endsWith('_skin')).map(k=>k.slice(0,-5)).sort();const want=[...src.matchAll(/([A-Za-z_]\w*)\s*:\s*\{\s*(?:\/\/[^\n]*\s*)*name\s*:/g)].map(m=>m[1]);if(!want.length)die('items.js 里没找到款式。每款第一项要写 name');
 try{new Function('window',src)({})}catch(e){die('items.js 写错了：'+e.message)}
 for(const i of want){const miss=PARTS.filter(p=>!files[`${i}_${p}`]);if(miss.length)die(`${i} 还缺图：${miss.map(p=>`${i}_${p}`).join('、')}（放进 ${d}，png 或 jpg）`)}
 for(const i of mine){if(!want.includes(i))die(`有 ${i} 的图，但 items.js 里没有 ${i} 这一款`);for(const p of PARTS){assets[i+cap(p)]=uri(small(files[`${i}_${p}`]));prep.push(i+cap(p))}}}
for(const i of stock)for(const p of PARTS)assets[i+cap(p)]??=uri(path.join(T,'images',`${i}_${p}.jpg`));for(const n of['desk','bag'])assets[n]=uri(path.join(T,'images',n+'.jpg'));
fs.rmSync(tmp,{recursive:true,force:true});const js=n=>text(path.join(T,'js',n+'.js'));
const merge=`(function(){var o={},m=window.__mine,s=window.ITEMS;for(var k in m)o[k]=m[k];${JSON.stringify(stock)}.forEach(function(k){if(!o[k])o[k]=s[k]});window.ITEMS=o;document.title='脆皮捏捏乐 · '+Object.keys(o).map(function(k){return o[k].name}).join('、')})();`;
const blocks=[`window.ASSETS=${JSON.stringify(assets)};window.PREP=${JSON.stringify(prep)};`,js('sounds'),src,'window.__mine=window.ITEMS;',js('items'),merge,...['sim','bag','render','prep','sound','main'].map(js)];
const html=text(path.join(T,'index.html')).replace('<!--SCRIPTS-->',()=>blocks.map(b=>`<script>${b.replaceAll('</script','<\\/script')}</script>`).join('\n'));
const out=path.resolve(arg.out);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html);console.log(`做好了：${out}（${(Buffer.byteLength(html)/1e6).toFixed(1)} MB，款式：${[...mine,...stock].join('、')}）`);
