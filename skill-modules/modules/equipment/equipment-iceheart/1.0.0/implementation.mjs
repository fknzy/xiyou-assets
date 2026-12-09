// 玄冰心 · pure host-neutral passive, no real-time / RNG, same implementation for preview and SDK.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured, EPS=1e-8;
const point=u=>({x:u.x,y:u.y}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createIceheartDescriptor(def){
 const r=def.skill.rules, id=def.id, version=def.version;
 const cue=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=name=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain:.5});
 function create(){
  let accumulated=0,readyAt=0,procs=0,affected=new Map();
  const emit=(e,name,cues,extra={})=>e.host.onEquipmentCue(cues,name,extra);
  function end(e,key,reason,u){let s=affected.get(key);if(!s)return false;affected.delete(key);if(alive(u))emit(e,'frost_end',[cue('shatter',u,{duration:.45}),snd('shatter')],{targetId:u.id,reason});return true}
  function tick(e){for(const [key,s] of affected){let u=e.units.find(x=>x.id===key);if(!alive(u)||e.now+EPS>=s.end)end(e,key,'expired',u)}if(!alive(e.owner))accumulated=0}
  function onHealthChanged(e,u,h){
   if(!alive(e.owner)||u.id!==e.owner.id||!(h.actual>0)||e.now+EPS<readyAt)return;
   accumulated+=h.actual;
   const threshold=e.owner.maxHp*r.thresholdMaxHpRatio;
   if(!(threshold>0)||accumulated+EPS<threshold)return;
   accumulated=0;readyAt=e.now+r.cooldown;procs++;
   const enemies=e.units.filter(v=>alive(v)&&v.team!==u.team&&distance(u,v)<=r.radius+EPS&&!e.host.controlImmune?.(v));
   emit(e,'iceheart_proc',[cue('ring',u,{duration:.7,layer:'ground'}),cue('crystal-rise',u,{duration:.65,layer:'ground'}),snd('proc')],{radius:r.radius,threshold,targets:enemies.map(x=>x.id)});
   for(let v of enemies){let key='equipment:'+id+':'+u.id+':'+v.id;
    affected.set(v.id,{id:key,targetId:v.id,sourceId:u.id,statusId:'iceheart_frost',end:e.now+r.duration,dispellable:true,script:true,debuff:true});
    emit(e,'frost_apply',[cue('attach',v,{duration:.4,layer:'actor'}),snd('attach')],{targetId:v.id});
   }
  }
  function active(e,u){const s=affected.get(u.id);return alive(u)&&s&&s.end>e.now+EPS?s:null}
  function modifiers(e,u){return active(e,u)?{attackSpeedMultiplier:1-r.attackSpeedReduction,attackSpeedSlowGroup:'iceheart'}:{}}
  function debuffs(e,u){const s=active(e,u);return s?[s]:[]}
  function removeDebuff(e,u,key){const s=active(e,u);return s?.id===key?end(e,u.id,'dispelled',u):false}
  function visuals(e){return [...affected.values()].flatMap(s=>{let u=e.units.find(v=>v.id===s.targetId);return active(e,u??{})?[cue('frost',u,{key:s.id,loop:true,layer:'actor',duration:s.end-e.now,ownerId:u.id})]:[]})}
  function onDeath(e,u){if(u.id===e.owner?.id)accumulated=0;affected.delete(u.id)}
  return {state:()=>({active:false,readyAt,details:{accumulated,procs,affected:[...affected.values()]}}),cast:()=>false,tick,onHealthChanged,modifiers,debuffs,removeDebuff,visuals,onDeath,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return {id,version,manifest:def,damageType:'none',create};
}
