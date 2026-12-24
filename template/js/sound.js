/* 声音：全部是提前做好的样本（素材/声音/生成声音.py），捏的时候只播放。
   16 个常驻声道，播一次只新建一个播放器。一次开裂 = 咔（大块低小块尖）+ 细碎 + 碎渣落下 */
(function(){
const NV=16,rnd=Math.random;
class Snd{
 constructor(){this.buf={};this.bag={};this.vi=0;this.lastSnap=-9;this.lastFrag=-9;this.lastFall=-9;this.pend=null;this.trav=0;this.raw=null;
  // 解码不需要用户点过，页面一打开就做好
  try{const A=window.AudioContext||window.webkitAudioContext;if(A){this.c=new A({latencyHint:'interactive'});this.build();this.ready=this.decode()}}catch(e){this.c=null}}
 build(){const c=this.c;const pre=this.pre=c.createGain();pre.gain.value=1.7;const cp=c.createDynamicsCompressor();cp.threshold.value=-9;cp.knee.value=5;cp.ratio.value=14;cp.attack.value=.0015;cp.release.value=.07;const out=this.out=c.createGain();out.gain.value=.92;pre.connect(cp);cp.connect(out);out.connect(c.destination);this.an=c.createAnalyser();this.an.fftSize=2048;out.connect(this.an);
  this.v=[];for(let i=0;i<NV;i++){const g=c.createGain();if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=(i%4-1.5)*.16;g.connect(p);p.connect(pre)}else g.connect(pre);this.v.push(g)}
  this.wet=c.createGain();this.wet.gain.value=0;this.wet.connect(pre);this.fz=c.createGain();this.fz.gain.value=0;this.fz.connect(pre);this.fg=0}
 async decode(){const S=window.SOUNDS||{};await Promise.all(Object.keys(S).map(async k=>{const b=atob(S[k]),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);this.buf[k]=await new Promise((r,j)=>{const p=this.c.decodeAudioData(u.buffer,r,j);if(p&&p.catch)p.catch(j)})}));window.SOUNDS=null;this.loop()}
 loop(){if(this.ls||!this.buf.wetloop)return;const s=this.ls=this.c.createBufferSource();s.buffer=this.kind===1&&this.buf.slushloop||this.buf.wetloop;s.loop=true;s.connect(this.wet);s.start();
  if(this.buf.fizzloop){const f=this.fs=this.c.createBufferSource();f.buffer=this.buf.fizzloop;f.loop=true;f.connect(this.fz);f.start()}}
 // 换夹心：0 果酱 1 冰沙 2 汽水。揉的声音跟着换
 fill(k){if(this.kind===k)return;this.kind=k;if(this.c)this.fz.gain.value=0;if(!this.ls)return;try{this.ls.stop();this.ls.disconnect();this.fs&&(this.fs.stop(),this.fs.disconnect())}catch(e){}this.ls=null;this.loop()}
 wetN(){return this.kind===1&&this.buf.slush_0?'slush_':'wet_'}
 // 碎片碾成渣
 grind(o,n){const c=this.c;if(!c||c.state!=='running')return;const t=c.currentTime;if(t-this.lastFrag<.055)return;this.lastFrag=t;this.play(this.pick('frag_'+o.set,4),Math.min(.55,.16+n*.05),o.pitch*1.12);if(n>2&&rnd()<.5)this.play(this.pick('snap_'+o.set+'0',4),.30,o.pitch*1.1)}
 // 汽水：袋里越鼓泡越多，按下去放气
 soda(gas,press,act){const c=this.c;if(!c||c.state!=='running')return;const g=act?Math.min(.34,.05+gas*.12+(press?gas*.22:0)):0;if(Math.abs(g-(this.fg||0))>.01||(!g&&this.fg)){this.fg=g;this.fz.gain.setTargetAtTime(g,c.currentTime,.12)}if(press&&!this.wp&&gas>.12)this.play(this.pick('hiss_',3),Math.min(.8,.2+gas*.7),1);this.wp=press}
 // 手机浏览器要等第一次抬手才放声：那一下先记着，抬手时补上
 start(g){let c=this.c;if(!c)return;if(g&&c.state!=='running'&&this.tried&&performance.now()-this.tried>700){try{c.close()}catch(e){}this.ls=null;this.wk=0;this.c=c=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});this.build();this.loop();this.tried=0} // 苹果切后台回来偶尔救不活：换一个新的
  if(c.state==='running')this.tried=0;else{if(g&&!this.tried)this.tried=performance.now();const p=c.resume();if(p&&p.then)p.then(()=>{const q=this.pend;this.pend=null;if(q&&performance.now()-q.t<450)this.crack(q.k,q.n,q.big)}).catch(()=>{})}}
 pick(pre,n){const k=pre;let b=this.bag[k];if(!b||!b.length){b=[];for(let i=0;i<n;i++)b.splice(rnd()*(b.length+1)|0,0,i);if(b[b.length-1]===this['l_'+k])b.reverse();this.bag[k]=b}const i=b.pop();this['l_'+k]=i;return pre+i}
 play(name,vol,rate,delay){const c=this.c,b=this.buf[name];if(!c||!b||c.state!=='running')return;const g=this.v[this.vi++%NV],t=c.currentTime+(delay||0);if(g.src){try{g.src.disconnect()}catch(e){}}const s=c.createBufferSource();s.buffer=b;s.playbackRate.value=rate*(.94+rnd()*.13);g.gain.cancelScheduledValues(0);g.gain.value=vol;s.connect(g);s.start(t);g.src=s}
 crack(kind,n,big){const c=this.c;if(!c)return;if(c.state!=='running'){if(!this.pend||n>this.pend.n)this.pend={k:kind,n,big,t:performance.now()};return}
  const t=c.currentTime,k=kind.set,pr=kind.pitch,z=n>=9||big?2:n>=3?1:0,v=Math.min(1,.55+n*.045);
  if(t-this.lastSnap>.045||z>this.lz){this.play(this.pick('snap_'+k+z,4),v,pr);this.lastSnap=t;this.lz=z}
  if(t-this.lastFrag>.05){this.play(this.pick('frag_'+k,4),Math.min(.95,.34+n*.05),(z===2?.92:1.06)*pr,.007);this.lastFrag=t}
  if(t-this.lastFall>.16&&n>1){this.play(this.pick('fall_',4),Math.min(.6,.22+n*.03),1,.085+rnd()*.05);this.lastFall=t}}
 // 一袋多颗：每颗一声“咔”加一点爆汁；连着碎时每声轻一点、错开几毫秒，叠多了不糊
 pop(o,size,chain,x){const c=this.c;if(!c)return;if(c.state!=='running'){this.pend={k:o,n:9,big:true,t:performance.now()};return}
  const t=c.currentTime;this.dens=(this.dens||0)*Math.exp(-(t-(this.dt||0))*5)+1;this.dt=t;const v=(chain?.80:1)/Math.sqrt(Math.max(1,this.dens*.55)),r=o.pitch*(chain?1.22-size*.22+(rnd()-.5)*.16:1.02-(size-1)*.5),d=chain?rnd()*.012:0;
  this.play(this.pick('snap_'+o.set+(chain?(rnd()<.6?1:0):2),4),v,r,d);if(this.dens<4)this.play(this.pick('frag_'+o.set,4),v*(chain?.30:.6),r*1.05,d+.008);this.play(this.pick(this.wetN(),6),v*(chain?.34:.62),1.05,d+.022);if(!chain||rnd()<.3)this.play(this.pick('fall_',4),.28,1,d+.10)}
 crumble(o,n){const c=this.c;if(!c||c.state!=='running')return;const t=c.currentTime;if(t-this.lastFrag<.07)return;this.lastFrag=t;this.play(this.pick('frag_'+o.set,4),Math.min(.42,.12+n*.03),o.pitch*1.1);if(n>3)this.play(this.pick('snap_'+o.set+'0',4),.26,o.pitch)}
 press(goo,on){if(on)this.play(this.pick('press_',3),.5,1);this.play(this.pick('bag_',3),.10,1);if(goo>.012)this.play(this.pick(this.wetN(),6),.5,.95)}
 strain(){this.play(this.pick('strain_',3),.32,1)}
 frame(goo,speed,F,dt){const c=this.c;if(!c||c.state!=='running')return;const w=Math.min(1,goo*(this.kind===1?.12:.30)),k=F?w*Math.min(1,speed*.8):0,now=c.currentTime;
  if(Math.abs(k-(this.wk||0))>.015||(k===0&&this.wk)){this.wk=k;this.wet.gain.setTargetAtTime(k*.75,now,k?.018:.045);if(this.ls)this.ls.playbackRate.setTargetAtTime(.82+Math.min(.5,speed*.28),now,.04)}
  // 按手指走过的距离冒泡，不按时间
  if(F&&w>.04){this.trav+=speed*dt;if(this.trav>.11){this.trav=-rnd()*.06;this.play(this.pick(this.wetN(),6),.25+.5*w,.9+rnd()*.25)}}
  if(F&&speed>.5&&rnd()<dt*3)this.play(this.pick('bag_',3),.07,1)}
}
window.Snd=Snd;
})();
