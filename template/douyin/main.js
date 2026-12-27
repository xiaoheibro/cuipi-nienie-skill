// 仅作为小站适配试验。完整真机出画、触控和发布仍需验证。
import {feed} from './scenes/feed.js';
const ready=dy.deferFeedReady(),cv=document.createElement('canvas');
document.body.appendChild(cv);
const sound=TrialSound,points=new Set();
let R,s,id,detailFactory,scene,requested='feed',hidden=false,busy=false,once=true;
let safe={},L,ui,frameId=0,last=0,credit=0,lastBuzz=-999,idle=0,automatic=null;
function overlay(gl){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=140;
 const ctx=canvas.getContext('2d');
 const program=R.compile('#version 300 es\nlayout(location=0) in vec2 pos;out vec2 uv;void main(){gl_Position=vec4(pos,0.,1.);uv=vec2(pos.x*.5+.5,.5-pos.y*.5);}',
 '#version 300 es\nprecision mediump float;in vec2 uv;uniform sampler2D u;out vec4 c;void main(){c=texture(u,uv);}');
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 let prev='';
 return function draw(){
  const hint=requested==='feed'?'点一下，看看会变成什么':Play.state(s).tip;
  const key=id+hint+requested;
  if(prev!==key){
   prev=key;ctx.clearRect(0,0,640,140);ctx.fillStyle='#fff4da';ctx.fillRect(0,0,640,140);
   ctx.fillStyle='#692c19';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 38px sans-serif';
   ctx.fillText(ITEMS[id].name,320,40,365);ctx.font='26px sans-serif';ctx.fillText(hint,320,101,600);
   if(requested==='detail'){ctx.fillText('重捏',63,40);if(ORDER.length>1)ctx.fillText('换款',576,40)}
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  }
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.viewport(Math.round(L.x*L.z),Math.round((innerHeight-L.y-L.bh)*L.z),Math.round(L.bw*L.z),Math.round(L.bh*L.z));
  gl.useProgram(program.p);gl.uniform1i(program.u.u,0);gl.bindVertexArray(R.vQ);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);
 };
}
function layout(){
 const w=innerWidth,h=innerHeight,z=Math.min(1.3,720/w,1480/h);
 const W=Math.round(w*z),H=Math.round(h*z);
 if(W!==cv.width||H!==cv.height){cv.width=W;cv.height=H}
 const a=safe.safeArea||{},avoid=safe.avoidAreas||[];
 let l=Math.max(a.left||0,w*(requested==='detail'?.13:.20)),top=Math.max(a.top||0,h*.158);
 let bottom=Math.min(a.bottom||h,h*(requested==='detail'?.88:.74));
 l=Math.max(l,w-(a.right||w));
 for(const b of avoid){
  if(b.bottom<h*.33)top=Math.max(top,b.bottom+6);
  else if(b.top>h*.58)bottom=Math.min(bottom,b.top-4);
  else if(b.left>w*.58)l=Math.max(l,w-b.left+5);
  else if(b.right<w*.42)l=Math.max(l,b.right+5);
 }
 const bw=Math.max(1,w-2*l),bh=bw*140/640,scale=Math.max(10,Math.min(w*.495,(bottom-top-bh)*.58,bw*.75));
 L={W,H,w:W,h:H,z,cx:W*.5,cy:(top+bh+bottom)*.5*z,ox:0,oy:0,S:scale*z,bw,bh,x:l,y:top,top,bottom};
 wake();
}
function local(x,y){return [(x*L.z-L.cx)/L.S,(L.cy-y*L.z)/L.S]}
const input={
 button(x,y){
  if(requested!=='detail'||x<L.x||x>innerWidth-L.x||y<L.y||y>L.y+L.bh*.57)return null;
  const u=(x-L.x)/L.bw;
  return u<.20?'reset':u>.8&&ORDER.length>1?'next':null;
 },
 tap(x,y){
  const button=this.button(x,y);
  if(button){select(button==='reset'?id:ORDER[(ORDER.indexOf(id)+1)%ORDER.length]);return}
  if(requested!=='feed'||automatic||!this.down(90,x,y))return;
  const o=ITEMS[id];
  automatic=s.time+(o.layers?o.layers.delay+.036:o.shell.chargeMs?o.shell.chargeMs*.001+.045:o.loadMs?o.loadMs*.001+.05:.173);
 },
 down(i,x,y){
  if(!s||busy||y<L.top||y>L.bottom||x<L.x||x>innerWidth-L.x)return false;
  const [u,v]=local(x,y);if(!s.hit(u,v)||s.down(i,u,v)===false)return false;
  Play.mark(s);points.add(i);sound.unlock();wake();return true;
 },
 move(i,x,y){
  if(!points.has(i))return;
  const [u,v]=local(x,y);
  s.move(i,Math.max(-.8,Math.min(.8,u)),Math.max(-.8,Math.min(.8,v)));wake();
 },
 up(i,cancel){if(points.delete(i)&&s)s.up(i,cancel);wake()}
};
function release(){
 if(scene)scene.cancel();
 for(const i of points)input.up(i,true);
 automatic=null;points.clear();sound.stop();last=credit=0;
}
function wake(){if(!hidden&&!busy&&s&&!frameId)frameId=requestAnimationFrame(frame)}
function frame(now){
 frameId=0;if(hidden||busy||!s)return;
 if(last&&now-last<31){wake();return}
 credit+=Math.min(6,last?(now-last)*.12:4);last=now;
 const n=Math.max(1,Math.floor(credit));credit-=n;
 for(let i=0;i<n;i++){
  if(automatic&&s.time>=automatic){input.up(90,false);automatic=null}
  s.step(1/120,i,n);
 }
 s.pack();R.draw(L);ui();sound.events(s);
 if(now-lastBuzz>125&&s.events.some(e=>['pop','glass','crust','crack'].includes(e.t))){
  lastBuzz=now;try{if(dy.vibrateShort)dy.vibrateShort({})}catch(ignore){}
 }
 s.events.length=0;
 if(once){once=false;ready()}
 if(points.size||s.fingers.size||s.time-(s.busyT||0)<(s.kind===2?16:6))wake();else last=credit=0;
}
async function select(next){
 if(busy)return;release();busy=true;
 try{
  if(!R){R=new Renderer(cv);ui=overlay(R.gl)}else R.releaseItem();
  const bank=sound.prepare(ITEMS[next]);
  await loadItem(next);await R.load();
  s=makeSim(next);id=next;sound.select(await bank);R.setSim(s);
 }finally{busy=false;wake()}
}
const tap=feed(input);
function switchScene(name){
 release();requested=name;layout();scene=name==='feed'?tap:null;
 if(name==='detail'){
  if(!detailFactory)detailFactory=import('./scenes/detail.js');
  detailFactory.then(m=>{if(requested==='detail')scene=m.detail(input)});
 }
}
for(const key of ['pointerdown','pointermove','pointerup','pointercancel']){
 cv.addEventListener(key,e=>{
  if(!scene||busy||hidden||!s)return;
  if(key==='pointerdown')scene.down(e.pointerId,e.clientX,e.clientY);
  else if(key==='pointermove')scene.move(e.pointerId,e.clientX,e.clientY);
  else scene.up(e.pointerId,e.clientX,e.clientY,key==='pointercancel');
 });
}
dy.watchSafeArea(v=>{safe=v||{};layout()});
dy.onLifecycleChange(e=>{
 hidden=!e.visible;
 if(hidden){release();sound.pause();cancelAnimationFrame(frameId);frameId=0;return}
 sound.resume();switchScene(e.scene||'feed');wake();
});
layout();select(CURRENT).catch(e=>console.error(e.message));
