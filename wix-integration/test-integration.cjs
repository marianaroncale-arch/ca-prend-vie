const fs=require('fs'),vm=require('vm'),assert=require('assert');
(async()=>{
  const items=new Map();let user='member-A';
  const data={
    get:async(c,id)=>items.get(id)||null,
    insert:async(c,item)=>{if(items.has(item._id))throw Error('duplicate');items.set(item._id,item);return item;},
    query(){
      const filters=[];
      return {
        eq(k,v){filters.push([k,v]);return this;},
        limit(){return this;},
        async find(){return {items:[...items.values()].filter(x=>filters.every(([k,v])=>x[k]===v))};}
      };
    }
  };
  const source=fs.readFileSync(__dirname+'/aurora.web.js','utf8').replace(/^import .*;$/gm,'').replace(/export const /g,'const ');
  const ctx=vm.createContext({wixData:data,currentMember:{getMember:async()=>user?{_id:user}:undefined},webMethod:(p,fn)=>fn,Permissions:{SiteMember:'member'}});
  vm.runInContext(source+'\nglobalThis.api={getMyCards,collectFirstCard};',ctx);
  const proof={visited:['completion','satisfaction','certification','retour','forum'],hypothesis:1};
  assert.equal((await ctx.api.getMyCards()).length,0);
  await assert.rejects(()=>ctx.api.collectFirstCard({visited:[],hypothesis:1}));
  const first=await ctx.api.collectFirstCard({...proof,memberId:'member-B'});
  const second=await ctx.api.collectFirstCard(proof);assert.equal(items.size,1);assert.equal(first[0].at,second[0].at);
  assert.equal(items.values().next().value.memberId,'member-A');
  user='member-B';assert.equal((await ctx.api.getMyCards()).length,0);await ctx.api.collectFirstCard(proof);assert.equal(items.size,2);
  user=null;await assert.rejects(()=>ctx.api.getMyCards());
  console.log('PASS backend: caller identity, isolated reads, proof validation, duplicates, original date, guest rejected.');

  class Element {
    constructor(){this.children=[];this.events={};this.hidden=false;this.value='';this.classList={toggle(){}};}
    addEventListener(n,f){this.events[n]=f;} append(...x){this.children.push(...x);}replaceChildren(){this.children=[];}
    querySelector(){return this.button ||= new Element();}focus(){}showModal(){this.open=true;}close(){this.open=false;}
  }
  const els={};const get=id=>els[id] ||= new Element();
  const events={};const outbound=[];const ancestor={postMessage:(msg,origin)=>outbound.push({msg,origin})};ancestor.parent=ancestor;
  const win={parent:ancestor,addEventListener:(name,fn)=>{events[name]=fn;},confirm:()=>true};
  let uuid=0;
  const client=vm.createContext({document:{getElementById:get,createElement:()=>new Element(),querySelector:()=>get('collectible'),querySelectorAll:()=>get('choices').children.map(x=>x.children[0])},window:win,crypto:{randomUUID:()=>`uuid-${++uuid}`},URL,setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},localStorage:{getItem:()=>null,setItem(){}}});
  vm.runInContext(fs.readFileSync(__dirname+'/script.js','utf8'),client);
  vm.runInContext(fs.readFileSync(__dirname+'/wix-sync.js','utf8'),client);
  const hello=outbound[0].msg;
  events.message({data:{type:'AURORA_BRIDGE_READY',version:1,nonce:hello.nonce},source:ancestor,origin:'https://evil.example'});
  assert.equal(get('cloud-connect').disabled,true);
  const origin='https://www-marianaroncale-com.filesusr.com';
  events.message({data:{type:'AURORA_BRIDGE_READY',version:1,nonce:hello.nonce},source:ancestor,origin});
  assert.equal(get('cloud-connect').disabled,false);
  const loading=get('cloud-connect').events.click();
  let request=outbound.at(-1);assert.equal(request.origin,origin);assert.equal(request.msg.action,'LOAD');
  events.message({data:{type:'AURORA_RPC_RESULT',version:1,requestId:request.msg.requestId,ok:true,cards:[]},source:ancestor,origin});
  await loading;
  vm.runInContext("indicators.forEach(item=>{openIndicator(item);$('show-detail').events.click();});$('choices').children[1].children[0].events.change();",client);
  const collecting=win.auroraCloud.collect();request=outbound.at(-1);assert.equal(request.msg.action,'COLLECT');
  assert.equal(vm.runInContext('cards.length',client),0);
  events.message({data:{type:'AURORA_RPC_RESULT',version:1,requestId:request.msg.requestId,ok:true,cards:[{card:'repere-01',at:'2026-12-03T10:00:00Z'}]},source:ancestor,origin});
  await collecting;
  assert.equal(vm.runInContext('cards.length',client),1);
  events.message({data:{type:'AURORA_SIGNED_OUT',version:1},source:ancestor,origin});
  assert.equal(vm.runInContext('cards.length',client),0);assert.equal(get('collect-card').disabled,true);
  console.log('PASS client: rejected origin, handshake, exact target origin, account load, no optimistic award, confirmed award, logout clears collection.');
})().catch(error=>{console.error(error);process.exitCode=1;});
