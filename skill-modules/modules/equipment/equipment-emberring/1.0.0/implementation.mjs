// 赤焰戒 · deterministic passive; each wearer owns one burn per target.
const EPS=1e-8,alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const pos=u=>({x:u.x,y:u.y}),cmp=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
export function createEmberringDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:pos(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.46});
 function create(){
  let burns=new Map(),seen=new Set(),procs=0,refreshes=0,ticks=0;
  const emit=(e,name,cues,extra={})=>e.host.onEquipmentCue(cues,name,extra);
  function clear(e,u,key,reason){if(!burns.has(key))return false;burns.delete(key);if(alive(u))emit(e,'burn_end',[cue('expire',u,{duration:.4}),snd('expire')],{targetId:key,reason});return true}
  function advance(e,key){
   let s=burns.get(key),u=e.units.find(x=>x.id===key);if(!s)return;
   if(!alive(u)){burns.delete(key);return}
   while(s.nextTick<=s.end+EPS&&s.nextTick<=e.now+EPS&&alive(u)&&burns.get(key)===s){
    const amount=s.attackSnapshot*r.tickMultiplier;const due=s.nextTick;
    s.nextTick+=r.tickInterval;ticks++;
    e.host.damage(u,amount,{damageType:'magic',critical:false,triggerBasicAttack:false,sourceAttackId:s.attackId,kind:'equipment-emberring',scheduledAt:due});
    emit(e,'burn_tick',[cue('tick',u,{duration:.36}),snd('tick')],{targetId:key,amount,scheduledAt:due});
   }
   if(burns.get(key)===s){if(!alive(u))burns.delete(key);else if(e.now+EPS>=s.end)clear(e,u,key,'expired')}
  }
  function tick(e){for(const key of [...burns.keys()].sort(cmp))advance(e,key)}
  function applyCritical(e,c,t,b,kind){
   const hitId=kind==='basic'?b.attackId:b.hitId, key=kind+':'+String(hitId);
   if(!alive(e.owner)||!c||c.id!==e.owner.id||!alive(t)||t.team===c.team||b.kind!==kind||b.successful!==true||b.critical!==true||hitId==null||seen.has(key)||b.isEquipment===true||b.sourceType==='equipment')return;
   seen.add(key);advance(e,t.id);if(!alive(t))return;
   const attackSnapshot=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   if(!Number.isFinite(attackSnapshot)||attackSnapshot<0)return;
   const old=burns.get(t.id);
   const s={id:'equipment:'+id+':'+c.id+':'+t.id,targetId:t.id,sourceId:c.id,statusId:'emberring_burn',end:e.now+r.duration,nextTick:old?.nextTick??e.now+r.tickInterval,attackSnapshot,attackId:hitId,dispellable:true,script:true,debuff:true};
   burns.set(t.id,s);
   if(old){refreshes++;emit(e,'burn_refresh',[cue('refresh',t,{duration:.4}),snd('refresh')],{targetId:t.id,end:s.end,nextTick:s.nextTick,attackSnapshot})}
   else{procs++;emit(e,'burn_apply',[cue('ignite',t,{duration:.55}),snd('ignite')],{targetId:t.id,end:s.end,nextTick:s.nextTick,attackSnapshot})}
  }
  const onBasicAttack=(e,c,t,b)=>applyCritical(e,c,t,b,'basic');
  const onCriticalHit=(e,c,t,b)=>applyCritical(e,c,t,b,'skill');
  const active=(e,u)=>{let s=u&&burns.get(u.id);return alive(u)&&s&&e.now<s.end+EPS?s:null};
  function debuffs(e,u){let s=active(e,u);return s?[{...s}]:[]}
  function removeDebuff(e,u,key){let s=active(e,u);return s?.id===key?clear(e,u,u.id,'dispelled'):false}
  function visuals(e){return [...burns.values()].flatMap(s=>{let u=e.units.find(x=>x.id===s.targetId);return active(e,u)?[cue('burn',u,{key:s.id,loop:true,layer:'actor',duration:Math.max(0,s.end-e.now),ownerId:u.id})]:[]})}
  function onDeath(e,u){burns.delete(u.id)}
  return{state:()=>({active:false,readyAt:0,details:{procs,refreshes,ticks,burns:[...burns.values()].map(x=>({...x}))}}),cast:()=>false,tick,onBasicAttack,onCriticalHit,onDeath,debuffs,removeDebuff,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'magic',create}
}
