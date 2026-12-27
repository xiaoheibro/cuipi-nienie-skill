(function(){
'use strict';
const instructions={
 syrup:['三层糖衣','糖衣','脆皮','揉成团','把壳捏透，再揉糖心'],
 snow:['雪泡夹心','破冰','起泡','染色','揉开雪泡，捏爆一颗珠'],
 mochi:['软糯拉丝','压扁','撕开','提拉','拖出一条长丝'],
 chip:['轻薄干脆','掰开','碾碎','归拢','来回碾碎大片'],
 chocolate:['厚巧夹心','蓄力','掰开','拌匀','掰开再揉夹心'],
 glow:['夜光果冻','敲壳','捏开','画光','沿果冻画一条光线'],
 plush:['慢回弹','按住','压扁','松手','按住半秒再松开'],
 paste:['绵密厚泥','按压','露馅','推叠','推开一层厚馅'],
 skin:['软皮夹馅','压扁','拉开','挤馅','拖开薄皮挤出馅'],
 foil:['折痕留形','压凹','折起','压扁','按出折痕再推一推'],
 glass:['硬片夹心','裂纹','断片','拢回','掰开两层再揉动'],
 soda:['厚蜡汽水','轻点','憋住','冒泡','按住捏开厚壳'],
 fizzy:['糖壳汽水','敲开','鼓袋','放气','鼓起来后再按一次'],
 cream:['酥脆奶油','敲开','挤馅','揉拢','从边缘向中间推'],
 fruit:['薄脆流心','按开','露馅','揉拢','从裂口拖出馅'],
 bag:['一袋多颗','点破','划过','揉拢','一指划过几颗'],
 slush:['冰沙夹心','按破','划沟','染色','把颜色揉进冰沙']
};
function state(s){
 const o=ITEMS[s.id],f=o.feel,action=s.action||(s.action={path:0,release:0});
 let stage=0,k=0,star=false;
 if(s.layers){
  stage=s.units===s.maxUnits?2:s.units?1:0;
  k=stage===2?4:!s.units?0:!s.popped?1:s.units>.64*s.maxUnits?3:2;
  star=s.units===s.maxUnits&&action.path>.2;
  if(f==='snow')star=(s.layers.beads?s.pops>0:s.popped>0)&&s.mixed>.22;
  if(f==='mochi')star=!!s.drawn;
  if(f==='glow')star=s.popped>0&&action.path>.6;
  if(f==='skin'||f==='paste'||f==='chocolate')star=s.popped>0&&action.path>.35;
 }else if(s.multi){
  stage=s.popped===s.nb?2:s.popped?1:0;k=stage===2?4:s.popped?2:0;
  star=s.popped>=Math.min(s.nb,f==='slush'?1:3)&&action.path>.25&&(f!=='slush'||s.iceDyed);
 }else if(f==='plush'){
  stage=s.fs.some(f=>f.on)?1:action.release>0?2:0;k=stage===1?2:0;star=action.release>=.5;
 }else if(f==='skin'){
  stage=s.popped?2:s.fs.length?1:0;k=stage;star=s.popped>0&&action.path>.25;
 }else if(f==='foil'){
  stage=s.popped||s.dent>.55?2:s.dent?1:0;k=stage;star=s.dent>.47&&action.path>.20;
 }else if(f==='chip'){
  stage=s.fine?2:s.broken?1:0;k=stage===2?3:stage;star=s.fine&&action.path>.4;
 }else if(f==='fizzy'){
  stage=s.gas>.12?2:s.broken?1:0;k=stage;star=action.hiss;
 }else if(f==='soda'){
  stage=s.popped?2:s.beads?1:0;k=stage;star=s.popped;
 }else{
  stage=s.vol>8?2:s.broken?1:0;k=stage;star=s.vol>5&&action.path>.22;
 }
 let tip=o.hint[k]||o.hint[0];
 if(s.layers&&stage===2&&s.layers.beads&&s.pearls.length&&s.pops===s.pearls.length)tip='珠子都爆啦，往中间揉一揉';
 return {stage,tip,star:!!star};
}
function mark(s){
 const a=s.action||(s.action={path:0,release:0});
 if(s.gas>.12)a.hiss=true;
}
window.Play={state,mark,instructions};
})();
