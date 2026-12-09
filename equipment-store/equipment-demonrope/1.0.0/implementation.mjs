// 缚妖索 · first successful basic per opposing genuine hero, once per battle.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured,EPS=1e-8;
const point=u=>({x:u.x,y:u.y});
export function createDemonropeDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const fx=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more}),snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  const seen=new Set(),used=new Set(),affected=new Map();
  const emit=(e,n,c,x)=>e.host.onEquipmentCue(c,n,x);
  function release(e,key,reason,u){const s=affected.get(key);if(!s)return false;affected.delete(key);if(alive(u))emit(e,'rope_end',[fx('unravel',u,{duration:.43}),snd('release')],{targetId:key,reason});return true}
  function onBasicAttack(e,c,t,b){
   if(!alive(e.owner)||c?.id!==e.owner.id||!alive(t)||c.team===t.team||b?.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId))return;
   seen.add(b.attackId);
   if(used.has(t.id)||!e.host.isHero(t)||t.isSummon||t.isOrdinary||t.summoned||e.host.controlImmune?.(t))return;
   used.add(t.id);const key='equipment:'+id+':'+c.id+':'+t.id;
   const s={id:key,targetId:t.id,sourceId:c.id,statusId:'demonrope_slow',end:e.now+r.duration,dispellable:true,script:true,debuff:true};
   affected.set(t.id,s);emit(e,'rope_bind',[fx('cast',c,{duration:.4}),{...fx('lash',{x:(c.x+t.x)/2,y:(c.y+t.y)/2},{duration:.4,layer:'actor',from:point(c),to:point(t),fit:'segment',angle:Math.atan2(t.y-c.y,t.x-c.x)}),worldWidth:.55},fx('knot',t,{duration:.5}),snd('bind')],{targetId:t.id,statusId:key,end:s.end})
  }
  function active(e,u){const s=u&&affected.get(u.id);return alive(u)&&s&&s.end>e.now+EPS?s:null}
  function modifiers(e,u){return active(e,u)?{moveSpeedMultiplier:1-r.moveSpeedReduction}:{}}
  function debuffs(e,u){const s=active(e,u);return s?[s]:[]}
  function removeDebuff(e,u,key){let s=active(e,u);return s?.id===key?release(e,u.id,'dispelled',u):false}
  function tick(e){for(const [id,s] of affected){const u=e.units.find(v=>v.id===id);if(!alive(u)||e.now+EPS>=s.end)release(e,id,'expired',u)}}
  function onDeath(e,u){affected.delete(u.id)}
  function visuals(e){return [...affected.values()].flatMap(s=>{const u=e.units.find(v=>v.id===s.targetId);return active(e,u)?[fx('bind-loop',u,{key:s.id,ownerId:u.id,loop:true,layer:'actor',duration:s.end-e.now})]:[]})}
  return{state:()=>({active:false,readyAt:0,details:{procs:used.size,usedTargets:[...used],affected:[...affected.values()]}}),cast:()=>false,onBasicAttack,modifiers,debuffs,removeDebuff,tick,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
