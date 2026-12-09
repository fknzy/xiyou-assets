// 镇岳甲: deterministic position/time passive shared by SDK and preview.
const EPS=1e-6, TIME_EPS=1e-9;
const activeUnit=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured&&Number.isFinite(u.x)&&Number.isFinite(u.y);
const point=u=>({x:u.x,y:u.y});
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const moved=(a,b)=>finite(a)&&finite(b)&&Math.hypot(a.x-b.x,a.y-b.y)>EPS;
export function createMountainarmorDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const fx=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const sound=name=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain:.48});
 function create(){
  let anchor=null,lastPosition=null,stationarySince=null,stationaryFor=0,fortified=false,procs=0;
  const emit=(e,name,cues,extra={})=>e.host.onEquipmentCue(cues,name,extra);
  function reset(e,u,reason){
   if(fortified&&finite(u))emit(e,'mountainarmor_break',[fx('break',u,{duration:.48,layer:'ground'}),sound('break')],{ownerId:u.id,reason});
   fortified=false;stationaryFor=0;
   if(activeUnit(u)){anchor=point(u);lastPosition=point(u);stationarySince=e.now;}
   else{anchor=null;lastPosition=null;stationarySince=null}
  }
  function tick(e){
   const u=e.owner;
   if(!activeUnit(u)){if(stationarySince!==null||fortified)reset(e,u,'unavailable');return}
   if(stationarySince===null){reset(e,u,'initial');return}
   // Anchor detects accumulated micro-movement; last position catches individual displacement.
   if(moved(anchor,u)||moved(lastPosition,u)){reset(e,u,'position-change');return}
   lastPosition=point(u);
   stationaryFor=Math.max(0,e.now-stationarySince);
   if(!fortified&&stationaryFor+TIME_EPS>=r.stationaryDuration){
    fortified=true;procs++;
    emit(e,'mountainarmor_fortify',[fx('rise',u,{duration:.66,layer:'ground'}),fx('crest',u,{duration:.48,layer:'actor'}),sound('fortify')],{ownerId:u.id,damageReduction:r.damageReduction});
   }
  }
  function onMove(e,u,ev){
   if(!u||u.id!==e.owner?.id)return;
   if(!activeUnit(e.owner)){reset(e,e.owner,'unavailable');return}
   if(!moved(ev?.from,ev?.to))return;
   // Host passes event after actual movement; target point is used if position commit is pending.
   reset(e,e.owner,ev.reason??'movement');
   if(finite(ev.to)){anchor=point(ev.to);lastPosition=point(ev.to)}
  }
  function onDeath(e,u){if(u?.id===e.owner?.id){fortified=false;anchor=null;lastPosition=null;stationarySince=null;stationaryFor=0}}
  function protectedAt(e,u){return u?.id===e.owner?.id&&activeUnit(u)&&fortified&&!moved(anchor,u)&&!moved(lastPosition,u)}
  function modifiers(e,u){return protectedAt(e,u)?{damageTakenMultiplier:1-r.damageReduction}:{}}
  function visuals(e){const u=e.owner;if(!protectedAt(e,u))return [];return [fx('foundation',u,{loop:true,key:id+':ground:'+u.id,ownerId:u.id,layer:'ground'}),fx('aegis',u,{loop:true,key:id+':actor:'+u.id,ownerId:u.id,layer:'actor'})]}
  return{state:()=>({active:false,readyAt:0,details:{stationarySince,stationaryFor,fortified,procs,lastPosition}}),cast:()=>false,tick,onMove,onDeath,modifiers,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
