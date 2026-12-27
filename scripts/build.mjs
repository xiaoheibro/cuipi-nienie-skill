#!/usr/bin/env node
// Node 单文件入口。不依赖包管理器。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url)),T=path.join(dir,'../template');
const opt={with:'',id:'toy',feel:'syrup',target:'web'},argv=process.argv.slice(2);
const die=msg=>{console.error('没做成：'+msg);process.exit(1)};
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const code=p=>read(path.join(T,p));
const enc=v=>JSON.stringify(v).replaceAll('<','\\u003c');
for(let i=0;i<argv.length;i+=2){
 if(!/^--(image|project|out|name|id|feel|with|target)$/.test(argv[i])||!argv[i+1])die('参数需要名称和值');
 opt[argv[i].slice(2)]=argv[i+1];
}
if(!opt.out)die('缺 --out 输出路径');
if(opt.target!=='web'){
 for(const py of ['python3','python']){
  const r=spawnSync(py,[path.join(dir,'build.py'),...argv],{stdio:'inherit'});
  if(!r.error)process.exit(r.status??1);
 }
 die('平台包需要已有的 Python 3。离线网页不需要。');
}
function picture(p){
 const data=fs.readFileSync(p);
 const mime=data.subarray(0,2).toString('hex')==='ffd8'?'jpeg':data.subarray(1,4).toString()==='PNG'?'png':data.subarray(8,12).toString()==='WEBP'?'webp':'';
 if(!mime)die('图片打不开 '+p);
 return 'data:image/'+mime+';base64,'+data.toString('base64');
}
const scripts=[],pics=Object.create(null),bytes={},own=new Set();
function add(s){scripts.push('<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>')}
add('window.ITEMS={};window.STOCK={};window.RECIPE=null;');
for(const f of ['desk','bag','neutral'])pics[f]=picture(path.join(T,'images',f+'.jpg'));
let rows;
if(opt.image){
 if(opt.project)die('作品文件夹和单图二选一');
 rows=[{name:opt.name||path.parse(opt.image).name,id:opt.id,feel:opt.feel}];
 pics[opt.id+'_skin']=picture(opt.image);
}
if(opt.project){
 const d=path.join(opt.project,'images'),json=path.join(opt.project,'recipe.json');
 if(!fs.existsSync(d))die('缺 images 目录');
 for(const name of fs.readdirSync(d)){
  if(!/^[A-Za-z_]\w*_(skin|flesh|goo)\.(png|jpe?g|webp)$/i.test(name))continue;
  const key=path.parse(name).name;
  if(pics[key])die('同一张图出现两次 '+key);
  pics[key]=picture(path.join(d,name));
 }
 if(fs.existsSync(json))rows=[].concat(JSON.parse(read(json)));
 else{
  const data=read(path.join(opt.project,'items.js'));
  for(const m of data.matchAll(/([A-Za-z_]\w*)\s*:\s*\{\s*(?:\/\/[^\n]*\s*)*name\s*:/g)){
   own.add(m[1]);
   for(const part of ['skin','flesh','goo'])if(!pics[m[1]+'_'+part])die('缺少 '+m[1]+'_'+part+' 图片');
  }
  if(!own.size)die('旧项目每款首项应为 name');
  add(data);
 }
}
if(rows){
 for(const item of rows){
  const id=item.id;
  if(!/^[a-z][a-z0-9_]{0,40}$/.test(id)||!item.name||own.has(id)||!pics[id+'_skin'])die('缺少名字、款号不对或缺少 '+id+'_skin 图片');
  if(!'syrup snow mochi chip chocolate glow plush paste skin foil soda glass fruit cream bag slush'.split(' ').includes(item.feel||'syrup'))die('请检查 '+id+' 的手感 feel');
  if(item.color&&!/^#[a-f\d]{6}$/i.test(item.color))die('颜色要用 # 加六位色值');
  own.add(id);
 }
 add('window.RECIPE='+enc(rows)+';');
}
const stock=[...new Set(opt.with.split(/[,，\s]+/).filter(Boolean))];
if(!own.size&&!stock.length)die('要给 --project、--image 或 --with');
for(const id of stock){
 if(own.has(id))continue;
 if(!/^[a-z]+$/.test(id)||!fs.existsSync(path.join(T,'stock',id+'.js')))die('没有现成款 '+id);
 add(code('stock/'+id+'.js'));
 for(const k of ['skin','flesh','goo'])pics[id+'_'+k]=picture(path.join(T,'images',id+'_'+k+'.jpg'));
}
for(const f of fs.readdirSync(path.join(T,'audio')))if(f.endsWith('.mp3'))bytes[f.slice(0,-4)]=fs.readFileSync(path.join(T,'audio',f)).toString('base64');
add('window.PICTURES='+enc(pics)+';window.SAMPLE_BYTES='+enc(bytes)+";window.inlineClip=n=>'data:audio/mpeg;base64,'+SAMPLE_BYTES[n];");
const modules=[...code('common.txt').trim().split(/\s+/),'web',...code('browser.txt').trim().split(/\s+/)];
for(const mod of modules)add(code('js/'+mod+'.js'));
const html=code('index.html').replace('<!--STYLE-->',()=>'<style>'+code('style.css')+'</style>').replace('<!--SCRIPTS-->',()=>scripts.join('\n'));
if(!/\.html?$/i.test(opt.out))die('请给 .html 路径');
fs.mkdirSync(path.dirname(path.resolve(opt.out)),{recursive:true});
fs.writeFileSync(opt.out,html);
console.log('已生成离线网页',opt.out);
