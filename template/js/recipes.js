// 新项目给 recipe.json，旧项目沿用 items.js。运行时只看材质及行为开关，不按名字选物理。
(function(){
'use strict';
const all=window.ITEMS||{},stock=window.STOCK||{},files=window.PICTURES||{};
const colors={syrup:'#ffae28',snow:'#d9f3ff',mochi:'#c6eb9e',chip:'#e4a744',chocolate:'#ffce96',
 glow:'#42dbff',plush:'#fff1b5',paste:'#d59d65',skin:'#efac34',foil:'#6e2c0d',soda:'#ab5413',
 glass:'#62adff',fruit:'#ff8239',cream:'#fff0b8',bag:'#b83f4e',slush:'#8d64cc'};
const hints={
 syrup:['点开糖衣','再按一下，挤出糖心','按住或划开剩下的脆皮','还有几块，再捏一下','往中间揉，点破小珠子'],
 snow:['轻点敲开冰壳','再按，挤出雪泡','按住，让白泡涨起来','捏掉剩下的冰壳','压破小珠，揉出一道花纹'],
 mochi:['按住，揉开软糯的外皮','拖动拉开糯皮','再揉几下，让馅露出来','拢回剩下的糯皮','捏住往上提，拉出长丝'],
 chip:['轻点，掰开脆片','沿着裂口继续压','把大块碾碎','把碎渣往中间拢','再碾一碾'],
 chocolate:['按住，等整块巧克力掰开','再压，露出夹心','顺着断面继续按','捏碎剩下的方块','把碎巧克力揉进馅里'],
 glow:['轻点，敲出一条亮缝','再按一下，看光透出来','按住，挤出发光果冻','捏掉最后一块','在果冻上画一道光'],
 plush:['按扁一处，再松手','压住一会儿','松开，看它慢慢鼓起来','换个地方再按','揉一揉边缘'],
 paste:['按开外皮，推出厚馅','顺着边缘推','按住，把厚馅推成小山','再推一下','把厚馅拢回去'],
 skin:['按住，往一边扯开薄皮','再拉开一点','压住破口，挤出馅','把剩下的皮揉进去','轻轻拢回，再把馅推开'],
 foil:['压一下，留下折痕','横着推，折痕会加深','继续压，挤出汽泡','从边上挤一挤','再压出一道折痕'],
 soda:['轻点出泡，按住捏爆','再按久一点','揉开汽水馅','往里推','揉一揉碎蜡'],
 glass:['点一下，让表面裂开','再点，掰开第二层','沿着裂缝往下按','把剩下的碎片压开','推开亮片，拢成一团'],
 fruit:['点一下敲开薄壳','压开裂口','继续揉出果肉','往中间挤','再揉一揉'],
 cream:['从一端往中间推','沿着酥皮挤','揉开酥皮和奶油','把碎屑拢回去','再推一推奶油'],
 bag:['点破一颗','划过旁边几颗','把果肉往一起揉','捏破剩下的几颗','拢起来再揉一下'],
 slush:['先按一颗，再划出沟','揉开碎冰','把颜色往另一边带','再划开一颗','搅匀冰沙']
};
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
const num=(v,a,b,f)=>v==null?f:Math.max(a,Math.min(b,Number(v)));
const sounds={sugar:'glass',e:'egg',o:'hard',wax:'wax',flaky:'wafer'};
function voice(o){
 const h=o.feel,kind=o.sound.set,g=sounds[kind]||'glass';
 const crack=[g+'1',g+'2'];
 const soft=h==='plush'||h==='mochi'||h==='skin';
 const dry=h==='chip'||h==='paste'||h==='chocolate'||h==='glass';
 return {pitch:o.sound.pitch||1,glass:g==='glass'?crack.concat('glass3'):crack,
  crust:h==='chocolate'?['wax1','hard1']:soft?['fold','breath']:['hard1','hard2'],
  grain:dry?['grit1','fall']:['grit2','fall'],wet:['wet1','wet2','wet3'],bag:['fold'],press:['press'],
  loop:[soft?'breath':h==='slush'?'ice':dry?'fold':'knead'],pop:['wet1','wet3'],hiss:['hiss'],foam:['fizz'],
  bend:['strain'],fold:['fold'],rise:['breath'],spark:['spark']};
}
function define(input){
 const id=input.id,h=input.feel||'syrup';
 if(!Object.prototype.hasOwnProperty.call(colors,h))throw Error('不认识的手感 '+h);
 const color=input.color||colors[h];
 if(!/^#[a-fA-F0-9]{6}$/.test(color))throw Error('颜色请用 # 加六位色值');
 const small=h==='bag'||h==='slush',flat=['chip','glass','chocolate'].includes(h);
 const soft=['plush','mochi','skin','paste'].includes(h);
 const mode=h==='soda'?'soda':h==='slush'?'slush':'';
 const o={
  name:input.name||id,feel:h,look:{color:rgb(color),chips:num(input.chunk,.65,1.8,1),matte:h==='paste'||h==='mochi',
   glow:h==='glow',foam:h==='snow',clear:!soft&&h!=='chip',pearlColor:rgb(input.pearlColor||(h==='glow'?'#3199ed':h==='snow'?'#6e3822':'#6f2e08'))},
  shape:small?{ax:.215,ay:.215,height:.18}:{from:'image',size:.684,height:h==='chip'?.105:h==='glass'?.094:h==='foil'?.22:flat?.19:.325,
   relief:flat||h==='foil'?.08:h==='plush'?.20:.35,flat:flat?.86:.49,cling:h==='plush'?.2:.42},
  shell:{thick:.022,cells:small?30:138,strength:num(input.strength,.45,2.2,1.04),clusters:small?7:34,snapAt:.62,
   uv:small?[1,1,0,0]:[.5/1.15,.5/1.15,.5,.5],inner:[1,.79,.48],rim:.024,crumb:20,bright:soft?.79:.92,
   bump:flat?.006:.014,rough:soft?.73:.2,gloss:soft?.08:.67},
  flesh:{hold:.238,back:.66,maxArea:1.29,stay:.28,mul:[1,1,1],add:[0,0,0],bump:.012},
  goo:{type:mode,thick:num(input.viscosity,.45,3,h==='mochi'?2.15:h==='paste'?2.38:h==='skin'?.66:1.23),
   amount:num(input.amount,10,780,h==='skin'?385:small?340:510),tint:[1,1,1],tint2:[1.16,1.15,1.12],
   wet:[.88,.65,.5],thin:rgb(color),strand:rgb(color).map(c=>c*.17),milky:soft},
  grain:'any',sound:{set:input.sound||({chip:'flaky',chocolate:'wax',bag:'e',slush:'wax',soda:'wax',cream:'flaky',fruit:'e',foil:'o'}[h]||'sugar'),
  pitch:num(input.pitch,.7,1.35,1)},hint:hints[h].slice()
 };
 if(small){
  const count=num(input.count,1,12,10),r=Math.min(.49,(h==='slush'?.55:.696)/Math.sqrt(count));
  o.bag={count,size:[r*.91,r*1.09],firm:.42,soft:.17,yield:[.10,.05],squash:1.63,burst:.17,
   rubTime:[.012,.073],squeeze:[.05,.13],chainGap:.062,slip:3.2,roll:.81,variants:input.variants===4?4:1,cells:30,candy:[.51,.13,.17]};
  o.shape={ax:r,ay:r,height:r*.85};
  if(h==='slush')o.goo.tint2=rgb(color);
 }else if(h==='chip'){
  Object.assign(o.shell,{crispOnly:true,ridge:.59,crush:.23,grind:1.66,thick:.012,cells:198,clusters:21,snapAt:.43,gloss:.11,rough:.58});
  o.flesh.dry=true;o.goo.amount=0;
 }else if(h==='plush'){
  o.flesh.rise=Math.log(2)/num(input.halfLife,.22,3.5,1.37);
  o.flesh.dry=true;o.goo.amount=0;o.shell.gloss=.035;
 }else if(h==='skin'){
  o.flesh.back=.18;o.flesh.hold=.152;o.flesh.stay=.58;o.flesh.mul=[.91,.46,.13];o.flesh.add=[.15,.053,.012];
  o.goo.amount=num(input.amount,25,460,155);o.shell.tear=true;o.loadMs=num(input.charge,120,900,260);
 }else if(h==='foil'){
  o.shell.gloss=.54;o.flesh.stay=.77;o.flesh.back=.024;o.flesh.hold=.16;
  o.shell.fold=true;o.goo.type='soda';o.goo.fizzMs=1050;o.goo.bubbles=.30;
  o.goo.amount=input.empty?0:num(input.amount,25,460,195);o.loadMs=num(input.charge,120,900,300);
  if(!o.goo.amount)o.hint[2]='松手，看看刚压出的折痕';
 }else if(h==='soda'){
  Object.assign(o.shell,{chargeMs:num(input.charge,160,820,350),stressMs:42,reach:.44,grind:.20,tapCrackOnly:true,previewFizz:true});
  Object.assign(o.goo,{fizzMs:1200,bubbles:.22,surge:64,drag:1.08,ceiling:.19,strands:70});
  Object.assign(o.flesh,{hold:.11,back:.02,spring:.09,stay:.78});o.film={bound:.716,carry:.74,press:.18};
 }else if(h==='cream'||h==='fruit'){
  o.shell.cells=196;o.shell.rough=.46;o.shell.gloss=.19;o.goo.milky=h==='cream';
 }else{
  const bar=h==='chocolate',pull=h==='skin'||h==='mochi',two=pull||h==='paste'||input.layers===2;
  const charge=bar?num(input.charge,120,850,330):0;
  const beads=num(input.beads,0,12,['syrup','glow','snow','chocolate'].includes(h)?9:0);
  if(h==='glass'){o.look.matte=true;o.look.clear=false}
  if(bar){o.shell.cells=94;o.shell.rough=.38;o.shell.gloss=.21}
  o.layers={regions:bar?24:34,perHit:bar?3:pull?3:4,delay:charge?charge/1000:pull?.19:.092,
   pressure:!!charge,pull,two,beads,hold:bar?.598:pull?.42:.295,repeat:pull?.28:.222,
   travel:pull?.22:.165,dragFirst:bar?charge/1000:pull?.165:.060,dragGap:bar?.142:.065,
   settle:h==='snow'?.17:h==='mochi'?.225:.275,cling:h==='mochi'?1.05:.73,
   middle:rgb(input.middle||({glass:'#7791dd',glow:'#9362f4',snow:'#90c5ea',chocolate:'#924229'}[h]||'#ffbd63'))};
  if(!beads&&h==='snow')o.hint[4]='把雪泡往中间推';
  if(!beads&&h==='syrup')o.hint[4]='向内揉成团，再向外拉';
  if(two&&h==='syrup')o.hint[0]='按开脆皮，挤出糖心';
 }
 if(input.hint)o.hint[0]=input.hint;
 return o;
}
const source=window.RECIPE;
if(source)for(const row of (Array.isArray(source)?source:[source])){
 const id=row.id;
 if(!/^[a-z][a-z0-9_]{0,40}$/.test(id)||id in all)throw Error('款号无效或重复 '+id);
 all[id]=define(row);
}
for(const id in stock)if(!all[id]){all[id]=stock[id];all[id].builtin=true}
for(const k of Object.keys(all)){
 const o=all[k];
 if(!o.feel){
  o.feel=o.bag?(o.goo.type==='slush'?'slush':'bag'):o.goo.type==='soda'?'fizzy':o.goo.milky&&o.sound.set==='flaky'?'cream':'fruit';
  o.hint=o.feel==='fizzy'?['敲开糖壳','等一会儿，袋子会鼓起来','再按一下，让气泡冒出来']:hints[o.feel].slice();
 }
 if(o.feel==='slush'&&!o.bag)o.feel='fruit';
 o.sound=voice(o);o.again=o.again||'重捏';
}
window.ITEMS=all;window.ORDER=Object.keys(all);
window.CURRENT=ORDER[0];
window.QUALITY={fps:30,dpr:[1.5,1.2,1],slow:21,windows:2,windowMs:1200,warmMs:1200,maxSide:840,rest:4,maxTouches:4};
})();
