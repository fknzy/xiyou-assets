// 天机符: guaranteed crit is reserved at authoritative basic-attack roll, not added afterward.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const idOk=x=>(typeof x==='string'&&x.length>0)||(typeof x==='number'&&Number.isFinite(x));
const point=u=>({x:u.x,y:u.y});
export function createHeavencharmDescriptor(def){
 const id=def.id,version=def.version;
 const fx=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more});
 const sound=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let charged=false,reserved=null,grants=0,consumed=0,released=0;
  const casts=new Set(),terminal=new Set();
  const own=(e,u)=>alive(e.owner)&&u?.id===e.owner.id;
  function emit(e,name,cues,more){e.host.onEquipmentCue(cues,name,more)}
  function onSkillComplete(e,u,v){
   if(!own(e,u)||v?.kind!=='active'||v.ownerId!==u.id||!idOk(v.castId)||casts.has(v.castId))return;
   casts.add(v.castId);
   if(v.successful!==true||v.canceled===true||charged)return;
   charged=true;grants++;
   emit(e,'heavencharm_charge',[fx('seal',u,{duration:.7,layer:'ground'}),fx('rise',u,{duration:.65}),sound('charge')],{castId:v.castId,ownerId:u.id});
  }
  function basicAttackCriticalOverride(e,u,v){
   if(!own(e,u)||v?.attackerId!==u.id||!idOk(v.attackId)||terminal.has(v.attackId)||!charged)return false;
   if(reserved!==null)return reserved===v.attackId;
   const t=e.units.find(x=>x.id===v.targetId);
   if(!alive(t)||t.team===u.team)return false;
   reserved=v.attackId;return true;
  }
  function onBasicAttackResolved(e,c,t,v){
   if(c?.id!==e.owner?.id||v?.attackerId!==c.id||v.kind!=='basic'||!idOk(v.attackId)||terminal.has(v.attackId))return;
   terminal.add(v.attackId);
   if(!charged||reserved!==v.attackId)return;
   reserved=null;
   if(v.successful!==true||v.canceled===true){released++;return}
   charged=false;consumed++;
   if(alive(c))emit(e,'heavencharm_critical',[fx('burst',c,{duration:.48}),...(t?[fx('impact',t,{duration:.5})]:[]),sound('critical')],{attackId:v.attackId,targetId:t?.id??v.targetId,critical:true});
  }
  function clear(){charged=false;reserved=null}
  function tick(e){if(!alive(e.owner))clear()}
  function onDeath(e,u){if(u?.id===e.owner?.id)clear()}
  const visuals=e=>alive(e.owner)&&charged?[fx('halo',e.owner,{key:id+':'+e.owner.id,loop:true,ownerId:e.owner.id,layer:'actor'})]:[];
  return{state:()=>({active:false,readyAt:0,details:{charged,reservedAttackId:reserved,grants,consumed,released}}),cast:()=>false,tick,onDeath,onSkillComplete,basicAttackCriticalOverride,onBasicAttackResolved,visuals,cues:(n,args)=>n==='onEquipmentCue'?args[0]:[]};
 }
 return{id,version,manifest:def,damageType:'none',create};
}
