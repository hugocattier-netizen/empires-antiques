
/* Plein écran natif quand l’app/le navigateur l’autorise.
   Sinon, repli immersif : le jeu remplit toute la zone accordée à la page
   et réserve la hauteur de la barre inférieure de l’hôte (--bottom-padding),
   pour qu’aucun contrôle ne reste caché dessous. */
(function(){
  var busy=false, nativeRefused=false, toast=null, toastTimer=0;

  function fullscreenElement(){
    return document.fullscreenElement || document.webkitFullscreenElement ||
      document.mozFullScreenElement || document.msFullscreenElement || null;
  }

  function isTouchDevice(){
    try{
      return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0;
    }catch(e){
      return navigator.maxTouchPoints>0;
    }
  }

  function ensureToast(){
    if(toast && document.body.contains(toast)) return toast;
    toast=document.createElement('div');
    toast.id='fullscreen-toast';
    toast.setAttribute('role','status');
    toast.setAttribute('aria-live','polite');
    document.body.appendChild(toast);
    return toast;
  }

  function showToast(message,duration){
    var el=ensureToast();
    el.textContent=message;
    el.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer=window.setTimeout(function(){ el.classList.remove('show'); }, duration||3200);
  }

  function sync(){
    var active=!!fullscreenElement();
    document.body.classList.toggle('native-fullscreen',active);
    if(active){
      nativeRefused=false;
      document.body.classList.remove('immersive-fallback');
    }
    window.requestAnimationFrame(function(){
      window.dispatchEvent(new Event('resize'));
    });
    return active;
  }

  function wait(ms){
    return new Promise(function(resolve){ window.setTimeout(resolve,ms); });
  }

  async function lockLandscape(){
    try{
      if(screen.orientation && screen.orientation.lock){
        var result=screen.orientation.lock('landscape');
        if(result && result.catch) await result;
      }
    }catch(e){}
  }

  function unlockOrientation(){
    try{
      if(screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    }catch(e){}
  }

  async function requestOn(element){
    if(!element) return false;
    var methods=['requestFullscreen','webkitRequestFullscreen','mozRequestFullScreen','msRequestFullscreen'];
    for(var i=0;i<methods.length;i++){
      var method=element[methods[i]];
      if(typeof method!=='function') continue;
      try{
        var result;
        if(methods[i]==='requestFullscreen'){
          try{
            result=method.call(element,{navigationUI:'hide'});
          }catch(e){
            result=method.call(element);
          }
        }else{
          result=method.call(element);
        }
        if(result && result.catch) await result;
      }catch(e){
        if(methods[i]==='requestFullscreen'){
          try{
            var retry=method.call(element);
            if(retry && retry.catch) await retry;
          }catch(e2){}
        }
      }
      await wait(160);
      if(fullscreenElement()) return true;
    }
    return false;
  }

  async function enter(options){
    options=options||{};
    if(options.onlyTouch && !isTouchDevice()) return false;
    if(fullscreenElement()){ sync(); return true; }
    if(busy) return false;
    if(options.auto && nativeRefused){
      document.body.classList.add('immersive-fallback');
      sync();
      return false;
    }

    busy=true;
    if(!options.auto) showToast('Demande de plein écran…',1800);
    try{
      var candidates=[
        document.documentElement,
        document.body,
        document.getElementById('root'),
        document.querySelector('.game-shell')
      ];
      var seen=[];
      for(var i=0;i<candidates.length;i++){
        var candidate=candidates[i];
        if(!candidate || seen.indexOf(candidate)!==-1) continue;
        seen.push(candidate);
        if(await requestOn(candidate)){
          document.body.classList.remove('immersive-fallback');
          await lockLandscape();
          sync();
          showToast('Plein écran activé. Le paysage est verrouillé si l’appareil l’autorise.',3000);
          return true;
        }
      }

      nativeRefused=true;
      document.body.classList.add('immersive-fallback');
      await lockLandscape();
      sync();
      showToast('Le plein écran natif est refusé par l’app ou le navigateur. Mode immersif activé : le jeu occupe tout l’espace disponible et reste au-dessus de la barre inférieure.',5600);
      return false;
    }finally{
      busy=false;
    }
  }

  async function exit(){
    var method=document.exitFullscreen || document.webkitExitFullscreen ||
      document.mozCancelFullScreen || document.msExitFullscreen;
    if(method){
      try{
        var result=method.call(document);
        if(result && result.catch) await result;
      }catch(e){}
    }
    unlockOrientation();
    sync();
  }

  async function toggle(){
    if(fullscreenElement()){
      await exit();
      showToast('Plein écran quitté.',1800);
      return false;
    }
    nativeRefused=false;
    return enter();
  }

  ['fullscreenchange','webkitfullscreenchange','mozfullscreenchange','MSFullscreenChange'].forEach(function(name){
    document.addEventListener(name,function(){
      if(!sync()) unlockOrientation();
    });
  });

  document.addEventListener('click',function(event){
    var target=event.target && event.target.closest ? event.target.closest('[data-fullscreen-toggle]') : null;
    if(target){
      event.preventDefault();
      toggle();
    }
  },true);

  window.__empiresEnterFullscreen=enter;
  window.__empiresToggleFullscreen=toggle;
})();
