(function(){
'use strict';
const $=id=>document.getElementById(id),lit=new Set(),stars=new Set(),many=ORDER.length>1;
let ready=false,buzz=true,tid=0;
const list=v=>Array.isArray(v)&&v.every(id=>ORDER.indexOf(id)>=0);
function warn(){message('这次进度可能存不住')}
function message(text){
 clearTimeout(tid);$('cheer').textContent=text;$('cheer').hidden=false;
 tid=setTimeout(()=>$('cheer').hidden=true,1850);
}
function save(){
 if(!ready||!window.Toy)return;
 Platform.save({v:1,id:Toy.current,lit:Array.from(lit),stars:Array.from(stars),mute:TrialSound.muted,buzz});
}
function setMute(value){
 TrialSound.mute(value);$('mute').setAttribute('aria-pressed',String(value));$('mute').setAttribute('aria-label',value?'打开声音':'静音');
}
async function boot(){
 document.body.style.backgroundImage='url("'+PICTURES.desk+'")';
 document.body.classList.toggle('many',many);$('book').hidden=!many;
 const saved=await Platform.read();
 $('buzz').hidden=!Platform.canBuzz;
 if(!saved||typeof saved!=='object'||Array.isArray(saved)){warn();return CURRENT}
 const empty=!Object.keys(saved).length;
 if(!empty&&(saved.v!==1||!list(saved.lit)||!list(saved.stars)||saved.stars.some(k=>saved.lit.indexOf(k)<0))){warn();return CURRENT}
 if(!empty){
  saved.lit.forEach(k=>lit.add(k));saved.stars.forEach(k=>stars.add(k));
  if(saved.mute===true)setMute(true);
  buzz=saved.buzz!==false;$('buzz').setAttribute('aria-pressed',String(buzz));
 }
 ready=true;return ORDER.indexOf(saved.id)<0?CURRENT:saved.id;
}
function title(o,id){
 clearTimeout(tid);$('cheer').hidden=true;
 const notes=Play.instructions[o.feel],row=document.querySelectorAll('#layers span');
 $('feel').textContent=(many?(ORDER.indexOf(id)+1)+' / '+ORDER.length+' · ':'')+notes[0];
 $('title').style.fontSize=Math.min(9.05,(many?62:73)/Math.max(4,o.name.length))+'em';
 document.body.classList.toggle('dark',!!(o.look&&o.look.glow));
 row.forEach((el,i)=>{el.lastChild.textContent=notes[i+1]});
 $('reset').querySelector('strong').textContent=many?'重捏':o.again||'重捏';
 save();
}
function touch(id){
 if(!many||lit.has(id))return;
 lit.add(id);save();if(lit.size===ORDER.length)message('全部点亮啦');
}
function award(id){
 if(!many||!lit.has(id)||stars.has(id))return;
 stars.add(id);save();message(stars.size===ORDER.length?'所有星星集齐啦':'★ 拿到一颗星');
}
function close(){ $('album').hidden=true;Toy.cover(false) }
$('close').onclick=close;
$('book').onclick=()=>{
 Toy.cover(true);$('album').hidden=false;
 $('progress').textContent='已点亮 '+lit.size+' / '+ORDER.length+'　★ '+stars.size+' / '+ORDER.length;
 const area=$('cards');area.textContent='';
 for(const id of ORDER){
  const node=document.createElement('button'),o=ITEMS[id];
  if(lit.has(id)){
   const im=new Image();im.alt='';im.src=PICTURES[id+'_skin'];node.appendChild(im);
   node.appendChild(document.createTextNode((stars.has(id)?'★ ':'')+o.name));
   const small=document.createElement('small');small.textContent=Play.instructions[o.feel][4];node.appendChild(small);
   node.onclick=()=>{close();if(Toy.current!==id)Toy.select(id)};
  }else{node.textContent='？　待点亮';node.disabled=true}
  area.appendChild(node);
 }
};
$('buzz').onclick=()=>{buzz=!buzz;$('buzz').setAttribute('aria-pressed',String(buzz));save()};
$('mute').onclick=()=>{setMute(!TrialSound.muted);save()};
window.Book={boot,title,touch,award,warn,pulse(){if(buzz)Platform.vibrate()}};
})();
