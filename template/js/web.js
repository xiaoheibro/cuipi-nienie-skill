// 网页只在可用时保存这套作品的图鉴，浏览器禁存时仍可玩。
(function(){
 const safe={top:0,bottom:0},key='cuipi.'+ORDER.join('.');
 let canWrite=false;
 window.Platform={safe,canBuzz:!!navigator.vibrate,
 async read(){try{const saved=JSON.parse(localStorage.getItem(key)||'{}');canWrite=true;return saved}catch(e){return null}},
 save(v){if(canWrite)try{localStorage.setItem(key,JSON.stringify(v))}catch(e){canWrite=false}},
 vibrate(){if(navigator.vibrate)try{navigator.vibrate(13)}catch(e){}}
 };
})();
