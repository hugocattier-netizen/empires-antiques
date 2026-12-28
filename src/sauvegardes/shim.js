
/* Sauvegardes locales : remplace le stockage Meta AI (fetch "actions") par localStorage,
   pour que sauvegardes/chroniques fonctionnent hors Meta AI (fichier local, Space). */
(function(){
  var KEY='empires-antiques-records-v1';
  function load(){ try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return{}} }
  function store(d){ try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){} }
  var origFetch=window.fetch?window.fetch.bind(window):null;
  window.fetch=function(url,opts){
    var u=String(url&&url.url||url||'');
    if(!/(^|\/)actions(\?|$)/.test(u)){ return origFetch?origFetch(url,opts):Promise.reject(new Error('offline')); }
    return new Promise(function(resolve){
      var reply=function(data,ok){ resolve({ok:ok!==false,status:ok===false?400:200,json:function(){return Promise.resolve(data)}}); };
      try{
        var body=JSON.parse((opts&&opts.body)||'{}'), args=body.args||{}, db=load();
        var coll=db[args.collection]||(db[args.collection]=[]);
        if(body.action==='records.list'){
          var limit=args.limit||100, start=args.cursor?parseInt(args.cursor,10)||0:0;
          var slice=coll.slice(start,start+limit);
          reply({data:{records:slice,next_cursor:start+limit<coll.length?String(start+limit):null}});
        }else if(body.action==='records.create'){
          var rec={id:'local-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e9).toString(36),value:args.value};
          coll.push(rec); store(db); reply({data:rec});
        }else if(body.action==='records.replace'){
          var i=coll.findIndex(function(r){return r.id===args.id});
          if(i<0){ reply({error:'introuvable'},false); return; }
          coll[i]={id:args.id,value:args.value}; store(db); reply({data:coll[i]});
        }else if(body.action==='records.delete'){
          db[args.collection]=coll.filter(function(r){return r.id!==args.id}); store(db); reply({data:{id:args.id}});
        }else reply({error:'action inconnue'},false);
      }catch(e){ reply({error:String(e&&e.message||e)},false); }
    });
  };
})();
