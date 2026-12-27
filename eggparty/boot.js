(function(){
  const startup=document.getElementById('startup');
  const retry=document.getElementById('retry');
  const timer=setTimeout(()=>fail('装袋有点慢，等一等或重新装袋'),9500);
  function fail(message){
    clearTimeout(timer);
    startup.hidden=false;
    document.getElementById('prep').textContent=message;
    document.getElementById('app').setAttribute('aria-busy','false');
    document.getElementById('photo').hidden=true;
    retry.hidden=false;
  }
  retry.addEventListener('click',()=>{retry.disabled=true;window.location.reload();});
  window.bagBoot={ready:()=>clearTimeout(timer),fail};
})();
