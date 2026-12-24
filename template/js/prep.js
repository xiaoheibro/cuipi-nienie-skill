/* 新图自动对位：找出纯色背景里的果子，把轮廓对齐成正圆，背景用边缘颜色填满。
   整张都是表面、没有背景的图，原样使用。只处理 window.PREP 里列出的新图 */
(function(){
const load=Renderer.prototype.load,N=1024;
function px(im,crop){const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true}),w=im.naturalWidth,h=im.naturalHeight,s=crop?Math.min(w,h):0;crop?x.drawImage(im,(w-s)/2,(h-s)/2,s,s,0,0,N,N):x.drawImage(im,0,0,N,N);return{c,x,d:x.getImageData(0,0,N,N)}}
// 在一个方格里找果子：返回中心和各方向半径；找不到返回 null
function find(d,x0,y0,S){const p=d.data,at=(x,y)=>((y0+y)*N+x0+x)*4,m=Math.round(S*.02),q=Math.round(S*.05),cs=[[m,m],[S-m-q,m],[m,S-m-q],[S-m-q,S-m-q]].map(([a,b])=>{let r=0,g=0,l=0;for(let y=0;y<q;y++)for(let x=0;x<q;x++){const i=at(a+x,b+y);r+=p[i];g+=p[i+1];l+=p[i+2]}return[r/q/q,g/q/q,l/q/q]});
 const bg=[0,1,2].map(k=>(cs[0][k]+cs[1][k]+cs[2][k]+cs[3][k])/4);if(cs.some(c=>Math.max(...c.map((v,k)=>Math.abs(v-bg[k])))>34))return null;
 const on=(x,y)=>{x|=0;y|=0;if(x<0||y<0||x>=S||y>=S)return false;const i=at(x,y);return Math.max(Math.abs(p[i]-bg[0]),Math.abs(p[i+1]-bg[1]),Math.abs(p[i+2]-bg[2]))>40};
 let a=S,b=0,c=S,e=0;for(let y=0;y<S;y+=2){let n=0,l=S,r=0;for(let x=0;x<S;x+=2)if(on(x,y)){n++;if(x<l)l=x;if(x>r)r=x}if(n>S*.03){if(y<c)c=y;if(y>e)e=y;if(l<a)a=l;if(r>b)b=r}}
 if(b-a<S*.35||e-c<S*.35||(b-a>S*.985&&e-c>S*.985))return null;const cx=(a+b)/2,cy=(c+e)/2,M=360,R=new Float32Array(M);
 for(let k=0;k<M;k++){const t=k/M*Math.PI*2,u=Math.cos(t),v=Math.sin(t);let r=S*.72,hit=0;for(;r>S*.1;r--){if(on(cx+u*r,cy+v*r)){if(++hit>=4)break}else hit=0}R[k]=r+3}
 const Q=new Float32Array(M);for(let k=0;k<M;k++){const z=[];for(let j=-9;j<=9;j++)z.push(R[(k+j+M)%M]);z.sort((a,b)=>a-b);Q[k]=z[9]}return{cx,cy,R:Q}}
// 把找到的果子画进目标圆
function disc(src,f,x0,y0,S,out,ox,oy,T,rad){const p=src.data,o=out.data,M=360;for(let y=0;y<T;y++)for(let x=0;x<T;x++){const X=(x+.5-T/2)/rad,Y=(y+.5-T/2)/rad,r=Math.min(.985,Math.sqrt(X*X+Y*Y)),t=Math.atan2(Y,X);let k=t/(Math.PI*2)*M;if(k<0)k+=M;const i=k|0,g=k-i,L=(f.R[i%M]*(1-g)+f.R[(i+1)%M]*g)*.975*r;
  const sx=Math.max(0,Math.min(S-2,f.cx+Math.cos(t)*L)),sy=Math.max(0,Math.min(S-2,f.cy+Math.sin(t)*L)),I=sx|0,J=sy|0,a=sx-I,b=sy-J,q=((y0+J)*N+x0+I)*4,z=((oy+y)*N+ox+x)*4;for(let c=0;c<3;c++)o[z+c]=(p[q+c]*(1-a)+p[q+4+c]*a)*(1-b)+(p[q+N*4+c]*(1-a)+p[q+N*4+4+c]*a)*b;o[z+3]=255}}
const plain=(x0,y0,S)=>({cx:S/2,cy:S/2,R:new Float32Array(360).fill(S*.44)});
/* 外形从图里来：纯色背景上的一整个东西 -> 抠轮廓 -> 从轮廓往里鼓起来。
   鼓起来用的是“吹膜”方程：宽的地方高、窄的地方低，圆形算出来正好是半球 */
function blurF(a,n,r){const b=new Float32Array(n*n);for(let p=0;p<2;p++)for(let d=0;d<2;d++){for(let j=0;j<n;j++){let s=0;const at=i=>d?i*n+j:j*n+i;for(let i=-r;i<=r;i++)s+=a[at(Math.max(0,Math.min(n-1,i)))];for(let i=0;i<n;i++){b[at(i)]=s/(2*r+1);s+=a[at(Math.min(n-1,i+r+1))]-a[at(Math.max(0,i-r))]}}a.set(b)}return a}
function edt(m,n,want){const I=1e9,g=new Float64Array(n*n),v=new Int32Array(n),z=new Float64Array(n+1),f=new Float64Array(n);for(let q=0;q<n*n;q++)g[q]=m[q]===want?0:I;
 for(let d=0;d<2;d++)for(let l=0;l<n;l++){const at=i=>d?l*n+i:i*n+l;for(let i=0;i<n;i++)f[i]=g[at(i)];let k=0;v[0]=0;z[0]=-I;z[1]=I;for(let q=1;q<n;q++){let s;while((s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]))<=z[k])k--;k++;v[k]=q;z[k]=s;z[k+1]=I}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;g[at(q)]=(q-v[k])**2+f[v[k]]}}return g}
function shape(id,s){const it=ITEMS[id],p=s.d.data,M=512,m=new Uint8Array(M*M),bad=x=>{throw Error(it.name+'的外皮图'+x+'。请重出一张：一整个东西、放在正中间、四周留空、背景是一种纯色')};
 const px4=(x,y)=>{const q=(y*2*N+x*2)*4,r=[0,0,0];for(const o of[0,4,N*4,N*4+4])for(let c=0;c<3;c++)r[c]+=p[q+o+c]/4;return r};
 const cs=[[8,8],[M-9,8],[8,M-9],[M-9,M-9]].map(([x,y])=>{const r=[0,0,0];for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){const c=px4(x+i,y+j);for(let k=0;k<3;k++)r[k]+=c[k]/169}return r}),bg=[0,1,2].map(k=>cs.map(c=>c[k]).sort((a,b)=>a-b).slice(1,3).reduce((a,b)=>a+b)/2);
 if(cs.filter(c=>Math.max(...c.map((v,k)=>Math.abs(v-bg[k])))>40).length>1)bad('背景不是纯色，抠不出轮廓');
 // 背景 = 和四角颜色接近，或者只是背景上的一点影子；从四边往里漫
 const near=new Uint8Array(M*M);for(let y=0,q=0;y<M;y++)for(let x=0;x<M;x++,q++){const c=px4(x,y),d=Math.max(Math.abs(c[0]-bg[0]),Math.abs(c[1]-bg[1]),Math.abs(c[2]-bg[2])),k=c.map((v,i)=>(v+6)/(bg[i]+6)),a=(k[0]+k[1]+k[2])/3;near[q]=d<16?2:d<26||(a>.72&&a<1.08&&Math.max(...k)-Math.min(...k)<.05)?1:0}
 const st=[];for(let i=0;i<M;i++)st.push(i,(M-1)*M+i,i*M,i*M+M-1);const flood=(st,v,ok)=>{let n=0;while(st.length){const q=st.pop();if(m[q]||!ok(q))continue;m[q]=v;n++;const x=q%M;if(x)st.push(q-1);if(x<M-1)st.push(q+1);if(q>=M)st.push(q-M);if(q<M*M-M)st.push(q+M)}return n};
 flood(st,1,q=>near[q]);
 // 只留最大的一块；里面的大空洞（甜甜圈那种）也算背景
 let best=0,bv=0,v=2;for(let q=0;q<M*M;q++)if(!m[q]&&v<250){const n=flood([q],v,()=>true);if(n>best){best=n;bv=v}v++}if(best<M*M*.06)bad('里找不到东西');if(best>M*M*.93)bad('四周没留空，抠不出轮廓');
 {const w=new Uint8Array(M*M);for(let q=0;q<M*M;q++)if(m[q]===bv&&near[q]===2&&!w[q]){const s=[q],l=[];while(s.length){const k=s.pop();if(w[k]||m[k]!==bv||near[k]!==2)continue;w[k]=1;l.push(k);s.push(k-1,k+1,k-M,k+M)}if(l.length>M*M*.008)for(const k of l)m[k]=1}}
 let x0=M,x1=0,y0=M,y1=0;for(let y=0,q=0;y<M;y++)for(let x=0;x<M;x++,q++)if(m[q]===bv){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 const {GS,SR}=SIMC,cx=(x0+x1+1)/2,cy=(y0+y1+1)/2,L=Math.max(x1-x0,y1-y0)/2/.985,G2=GS*2,b=new Uint8Array(G2*G2);let area=0;
 for(let j=0;j<G2;j++)for(let i=0;i<G2;i++){const X=Math.round(cx+((i+.5)/G2*2-1)*SR*L-.5),Y=Math.round(cy-((j+.5)/G2*2-1)*SR*L-.5);if(X>=0&&Y>=0&&X<M&&Y<M&&m[Y*M+X]===bv){b[j*G2+i]=1;area++}}
 const di=edt(b,G2,0),dq=edt(b,G2,1),e=2*SR/G2,d=new Float32Array(GS*GS);for(let j=0;j<GS;j++)for(let i=0;i<GS;i++){let s=0;for(const o of[0,1,G2,G2+1]){const q=j*2*G2+i*2+o;s+=b[q]?Math.sqrt(di[q])-.5:.5-Math.sqrt(dq[q])}d[j*GS+i]=s/4*e}blurF(d,GS,1);for(let q=0;q<d.length;q++)d[q]-=.006;
 // 吹膜：里面每点 = 四邻平均 + 一点，轮廓上是 0
 const u=new Float32Array(GS*GS),L2=[];for(let q=0;q<u.length;q++)if(d[q]>0){L2.push(q);u[q]=d[q]*.5}for(let it=0;it<260;it++)for(const q of L2)u[q]+=1.93*((u[q-1]+u[q+1]+u[q-GS]+u[q+GS])*.25+.00004-u[q]);
 let mx=0;for(const q of L2)mx=Math.max(mx,u[q]);
 // 图上的明暗变成浅浅的起伏：可颂的一节一节、小熊的肚子
 const lum=new Float32Array(GS*GS),cv=new Float32Array(GS*GS);for(let j=0;j<GS;j++)for(let i=0;i<GS;i++){const q=j*GS+i;if(d[q]<=0)continue;const X=Math.max(0,Math.min(M-1,Math.round(cx+((i+.5)/GS*2-1)*SR*L))),Y=Math.max(0,Math.min(M-1,Math.round(cy-((j+.5)/GS*2-1)*SR*L))),c=px4(X,Y);lum[q]=(c[0]*.35+c[1]*.55+c[2]*.1)/255;cv[q]=1}
 const f1=blurF(lum.slice(),GS,2),w1=blurF(cv.slice(),GS,2),f2=blurF(lum.slice(),GS,8),w2=blurF(cv.slice(),GS,8),rl=it.shape.relief===undefined?.5:it.shape.relief,fl=it.shape.flat===undefined?.35:it.shape.flat,T=new Float32Array(GS*GS*4);
 for(let q=0;q<u.length;q++){if(d[q]>0){let h=u[q]/mx;h=h*(1-fl)+fl*Math.min(1,h*2.6/(1+h*1.6));const r=f1[q]/w1[q]-f2[q]/w2[q];h*=Math.max(.5,1+2*rl*r*Math.min(1,d[q]*9));u[q]=h}else u[q]=Math.max(-.3,d[q]*3);T[q*4]=u[q];T[q*4+1]=d[q];T[q*4+3]=1}
 // 外皮图：按同样的位置摆好；轮廓外面用边上的颜色往外抹，边上不露背景色
 const src=document.createElement('canvas');src.width=src.height=N;const sx=src.getContext('2d'),im=sx.createImageData(N,N),o=im.data,ed=edt(m.map(v=>v===bv?1:0),M,0);for(let y=0,q=0;y<N;y++)for(let x=0;x<N;x++,q+=4){const k=(y>>1)*M+(x>>1),a=ed[k]>9;o[q]=p[q];o[q+1]=p[q+1];o[q+2]=p[q+2];o[q+3]=a?255:0}sx.putImageData(im,0,0);
 const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),k=N/(2*SR*L*2),dr=()=>x.drawImage(src,N/2-cx*2*k,N/2-cy*2*k,N*k,N*k);dr();const lv=[c];for(let n=N/2;n>=2;n/=2){const a=document.createElement('canvas');a.width=a.height=n;const y=a.getContext('2d');y.drawImage(lv[lv.length-1],0,0,n,n);lv.push(a)}
 x.globalCompositeOperation='destination-over';for(let i=1;i<lv.length;i++)for(let z=0;z<3;z++)x.drawImage(lv[i],0,0,N,N);x.globalCompositeOperation='source-over';
 it.shell.uv=[.5/SR,.5/SR,.5,.5];(window.SHAPES=window.SHAPES||{})[id]={u,d,T,area:area*e*e};return c}
async function shapes(){for(const id in ITEMS)if(ITEMS[id].shape.from==='image'){const k=id+'Skin',im=new Image();im.src=ASSETS[k];await im.decode();ASSETS[k]=shape(id,px(im,true)).toDataURL('image/jpeg',.92)}}
async function prep(){for(const key of window.PREP||[]){if(/Skin$/.test(key)&&(ITEMS[key.slice(0,-4)]||{shape:{}}).shape.from==='image')continue;const im=new Image();im.src=ASSETS[key];try{await im.decode()}catch(e){throw Error('图片打不开：'+key)}
 const id=key.replace(/(Skin|Flesh|Goo)$/,''),it=ITEMS[id],s=px(im,true);if(/Skin$/.test(key)&&it){const out=s.x.createImageData(N,N);
  if(it.bag){const H=N/2,four=(it.bag.variants||4)>1,one=four?null:find(s.d,0,0,N)||plain(0,0,N);for(let v=0;v<4;v++){const X=(v%2)*H,Y=(v>>1)*H;four?disc(s.d,find(s.d,X,Y,H)||plain(X,Y,H),X,Y,H,out,X,Y,H,H/2*.94):disc(s.d,one,0,0,N,out,X,Y,H,H/2*.94)}s.x.putImageData(out,0,0)}
  else{const f=find(s.d,0,0,N);if(f){disc(s.d,f,0,0,N,out,0,0,N,N*.482);s.x.putImageData(out,0,0)}}}
 ASSETS[key]=s.c.toDataURL('image/jpeg',.9)}window.PREP=null}
Renderer.prototype.load=async function(){await prep();await shapes();return load.call(this)};
})();
