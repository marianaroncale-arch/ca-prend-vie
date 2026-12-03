// Substituir o código da página Teste Aurora no Wix.
import { currentMember } from 'wix-members-frontend';
import { getMyCards, collectFirstCard } from 'backend/aurora.web';

$w.onReady(function () {
  let busy = false;
  let lastMember;
  $w('#html1').onMessage(async (event) => {
    const msg = event.data;
    if (!msg || msg.version !== 1) return;
    if (msg.type === 'AURORA_CONNECTION_CHECK') {
      try {
        const member = await currentMember.getMember();
        const nextMember=member?._id || null;
        const changed=lastMember!==undefined && lastMember!==nextMember;
        lastMember=nextMember;
        $w('#html1').postMessage({type:'AURORA_CONNECTION_RESULT', status:nextMember?'connected':'guest',changed});
      } catch {
        $w('#html1').postMessage({type:'AURORA_CONNECTION_RESULT',status:'error'});
      }
      return;
    }
    if (msg.type !== 'AURORA_RPC' || !['LOAD','COLLECT'].includes(msg.action) ||
      typeof msg.requestId !== 'string' || msg.requestId.length > 100) return;
    if (busy) {
      $w('#html1').postMessage({type:'AURORA_RPC_RESULT',requestId:msg.requestId,ok:false,error:'Une requête est déjà en cours. Réessayez.'});
      return;
    }
    busy = true;
    try {
      const before = await currentMember.getMember();
      if (!before?._id) throw new Error('Connectez-vous au site puis rechargez cette page.');
      const cards = msg.action === 'LOAD' ? await getMyCards() : await collectFirstCard(msg.proof);
      const after = await currentMember.getMember();
      if (before._id !== after?._id) throw new Error('Le compte a changé. Rechargez cette page.');
      $w('#html1').postMessage({type:'AURORA_RPC_RESULT',requestId:msg.requestId,ok:true,cards});
    } catch (error) {
      console.error('AURORA : opération non enregistrée', error);
      $w('#html1').postMessage({type:'AURORA_RPC_RESULT',requestId:msg.requestId,ok:false,error:'Enregistrement indisponible. Vérifiez votre connexion et la configuration du site, puis réessayez.'});
    } finally { busy = false; }
  });
});
