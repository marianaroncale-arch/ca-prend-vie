// Pont expérimental : dashboard > ancêtre HTML Wix > code de page > backend.
// Aucun mot de passe, email ou identifiant de membre transmis au Genially.
(() => {
  const ancestors=[];
  let frame=window;
  try { for(let i=0;i<12 && frame.parent!==frame;i++){frame=frame.parent;ancestors.push(frame);} } catch {}
  const nonce=crypto.randomUUID();
  let bridge=null, bridgeOrigin=null, busy=false, onlineReady=false;
  const pending=new Map();
  const mode={active:false,render};
  window.auroraCloud=mode;
  const button=document.getElementById('cloud-connect');
  const message=document.getElementById('cloud-status');
  function trustedOrigin(origin){
    try {const u=new URL(origin);return u.protocol==='https:' && /(^|\.)(filesusr\.com|wix\.com|htmlcomponentservice\.com)$/.test(u.hostname);}catch{return false;}
  }
  function discover(){
    // Seul le message public de découverte utilise '*'. Il ne contient que le
    // protocole et un nonce aléatoire. Toutes les données utilisent l'origine exacte.
    ancestors.forEach(ancestor=>{try{ancestor.postMessage({type:'AURORA_HELLO',version:1,nonce},'*');}catch{}});
  }
  function rpc(action,proof){
    return new Promise((resolve,reject)=>{
      if(!bridge)return reject(new Error('Pont Wix introuvable. Vérifiez le nouveau code HTML du site.'));
      const requestId=crypto.randomUUID();
      const timer=setTimeout(()=>{pending.delete(requestId);reject(new Error('Le site ne répond pas. Réessayez.'));},25000);
      pending.set(requestId,{resolve,reject,timer});
      bridge.postMessage({type:'AURORA_RPC',version:1,requestId,action,proof},bridgeOrigin);
    });
  }
  function clearActivity(){
    state.visited.clear();state.notes={};state.hypothesis=null;state.active=null;
    cards=[];history=[];
    if(dialog.open)dialog.close();
    if($('kit-dialog').open)$('kit-dialog').close();
    $('question-note').value='';$('feedback').hidden=true;$('specific-feedback').textContent='';
    $('dashboard').hidden=false;$('hypothesis').hidden=true;
    document.querySelectorAll('input[name=hypothesis]').forEach(input=>{input.checked=false;});
    updateProgress();
  }
  function applyCards(items){
    if(!Array.isArray(items))throw new Error('Réponse de sauvegarde invalide.');
    const first=items.find(item=>item?.card==='repere-01' && typeof item.at==='string' && Number.isFinite(Date.parse(item.at)));
    cards=first?['repere-01']:[];
    history=first?[{card:'repere-01',at:first.at}]:[];
  }
  function render(){
    $('test-player').disabled=mode.active;
    $('erase-profile').hidden=mode.active;
    $('local-explanation').hidden=mode.active;
    button.textContent=mode.active?'Recharger ma collection en ligne':'Utiliser mon compte du site';
    button.disabled=busy || !bridge;
    if(mode.active){
      $('collect-card').disabled=busy || !onlineReady || cards.includes('repere-01') || state.hypothesis===null || state.visited.size!==5;
      $('save-status').textContent='Mode compte : seules les cartes sont sauvegardées en ligne après confirmation. Les notes et l’exploration restent dans cette page.';
    }
  }
  mode.collect=async()=>{
    if(!mode.active || !onlineReady || busy || state.visited.size!==5 || state.hypothesis===null || cards.includes('repere-01'))return;
    busy=true;renderKit();message.textContent='Enregistrement de votre carte en cours…';
    try{
      const result=await rpc('COLLECT',{visited:[...state.visited],hypothesis:state.hypothesis});
      applyCards(result);
      message.textContent='Carte enregistrée dans votre compte. Vous pouvez la retrouver sur un autre navigateur.';
    }catch(error){message.textContent=error.message+' La collecte en ligne n’est pas confirmée.';}
    finally{busy=false;renderKit();}
  };
  button.addEventListener('click',async()=>{
    if(busy)return;
    if(!mode.active){
      saveProgress(); // Conserver A/B sans importer leurs cartes dans le compte.
      mode.active=true;clearActivity();
    }
    busy=true;onlineReady=false;renderKit();
    message.textContent='Lecture de votre collection dans le compte du site…';
    try{applyCards(await rpc('LOAD'));onlineReady=true;message.textContent='Collection chargée depuis votre compte. Les profils A/B restent séparés.';}
    catch(error){cards=[];history=[];message.textContent=error.message;}
    finally{busy=false;renderKit();}
  });
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(!msg || msg.version!==1)return;
    if(msg.type==='AURORA_BRIDGE_READY' && msg.nonce===nonce && ancestors.includes(event.source) && trustedOrigin(event.origin)){
      if(bridge && (bridge!==event.source || bridgeOrigin!==event.origin))return;
      bridge=event.source;bridgeOrigin=event.origin;clearInterval(discoveryTimer);
      message.textContent='Pont vers le site détecté. Cliquez sur Utiliser mon compte du site.';render();return;
    }
    if(event.source!==bridge || event.origin!==bridgeOrigin)return;
    if(msg.type==='AURORA_SIGNED_OUT' && mode.active){
      pending.forEach(request=>{clearTimeout(request.timer);request.reject(new Error('Le compte a changé. Rechargez la page.'));});pending.clear();
      onlineReady=false;clearActivity();message.textContent='Compte déconnecté. Connectez-vous puis rechargez cette page.';renderKit();
    }
    if(msg.type==='AURORA_RPC_RESULT' && pending.has(msg.requestId)){
      const request=pending.get(msg.requestId);pending.delete(msg.requestId);clearTimeout(request.timer);
      if(msg.ok)request.resolve(msg.cards);else request.reject(new Error(msg.error||'Opération indisponible.'));
    }
  });
  let attempts=0;
  const discoveryTimer=setInterval(()=>{
    discover();
    if(++attempts>=15){clearInterval(discoveryTimer);if(!bridge)message.textContent='Mode local disponible. Pont Wix non détecté : installez le nouveau code HTML et rechargez la page publiée.';}
  },1000);
  discover();render();
})();
