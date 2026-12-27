// 仅小工具包载入，读失败时不能提交空进度。
(function(){
 const safe={top:0,bottom:0},key='cuipi.'+ORDER.join('.').slice(0,96);
 let host,version=0,canWrite=false,chain=Promise.resolve();
 const limit=(f,ms)=>Promise.race([f,new Promise(resolve=>setTimeout(()=>resolve(null),ms))]);
 function bounds(i){
  if(!i)return;
  const a=i.safeArea||{},buttons=i.menuButtons||{};
  safe.top=a.top||0;
  for(const k of ['capsule','back','me','share'])if(buttons[k])safe.top=Math.max(safe.top,(buttons[k].bottom||0)+6);
  safe.bottom=a.bottom?Math.max(0,(i.windowHeight||innerHeight)-a.bottom):0;
  if(window.Toy)Toy.layout();
 }
 window.Platform={safe,
  get canBuzz(){return version>=9500&&host&&typeof host.vibrateShort==='function'},
  async read(){
   try{
    const x=window.xhs||{};host=x.miniTool;
    if(!host)return {};
    let a=x.launchOptions||{};
    if(!a.miniToolEnv&&host.getLaunchOptions)a=await limit(host.getLaunchOptions(),520)||{};
    const env=a.miniToolEnv||{};version=Math.floor(Number(env.buildVersion)/1000);
    if(version>=9490){
     bounds(env.windowInfo);
     function sync(){if(host.getWindowInfo)try{Promise.resolve(host.getWindowInfo()).then(bounds).catch(()=>{})}catch(ignore){}}
     sync();window.addEventListener('resize',sync);
    }
    if(!(version>=9460&&host.getStorage&&host.setStorage))return null;
    const row=await limit(host.getStorage({key}),850);
    if(!row||row.errMsg!=='getStorage:ok'||row.data!==null&&typeof row.data!=='string')return null;
    const state=row.data?JSON.parse(row.data):{};
    canWrite=true;return state;
   }catch(error){return null}
  },
  save(v){
   if(!canWrite)return;
   chain=chain.then(async()=>{
    if(!canWrite)return;
    try{const res=await limit(host.setStorage({key,data:JSON.stringify(v)}),1000);
     if(res&&res.errMsg==='setStorage:ok')return;
    }catch(ignore){}
    canWrite=false;if(window.Toy)Toy.warn();
   });
  },
  vibrate(){if(this.canBuzz)try{Promise.resolve(host.vibrateShort({type:'light'})).catch(()=>{})}catch(e){}}
 };
})();
