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
async function prep(){for(const key of window.PREP||[]){const im=new Image();im.src=ASSETS[key];try{await im.decode()}catch(e){throw Error('图片打不开：'+key)}
 const id=key.replace(/(Skin|Flesh|Goo)$/,''),it=ITEMS[id],s=px(im,true);if(/Skin$/.test(key)&&it){const out=s.x.createImageData(N,N);
  if(it.bag){const H=N/2,four=(it.bag.variants||4)>1,one=four?null:find(s.d,0,0,N)||plain(0,0,N);for(let v=0;v<4;v++){const X=(v%2)*H,Y=(v>>1)*H;four?disc(s.d,find(s.d,X,Y,H)||plain(X,Y,H),X,Y,H,out,X,Y,H,H/2*.94):disc(s.d,one,0,0,N,out,X,Y,H,H/2*.94)}s.x.putImageData(out,0,0)}
  else{const f=find(s.d,0,0,N);if(f){disc(s.d,f,0,0,N,out,0,0,N,N*.482);s.x.putImageData(out,0,0)}}}
 ASSETS[key]=s.c.toDataURL('image/jpeg',.9)}window.PREP=null}
Renderer.prototype.load=async function(){await prep();return load.call(this)};
})();
