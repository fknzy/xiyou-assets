// 聚灵珠 — deterministic, once-per-cast completed active skill refund.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y});
export function createSpiritorbDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=(name,gain=.45)=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain});
 function create(){
  const seen=new Set();let procs=0,totalRefund=0,lastRefund=0,lastRequested=0,lastCastId=null;
  function onSkillComplete(e,u,v){
   if(!alive(e.owner)||!u||u.id!==e.owner.id||v?.ownerId!==u.id||v.kind!=='active'||
      (typeof v.castId!=='string'&&typeof v.castId!=='number')||v.castId===''||seen.has(v.castId))return;
   // Completion IDs are terminal (including canceled completions and full energy).
   seen.add(v.castId);
   if(v.successful!==true||v.canceled===true||!Number.isFinite(v.energySpent)||v.energySpent<=0||
      u.hasEnergy===false||(Number.isFinite(u.maxEnergy)&&u.maxEnergy<=0))return;
   const requested=v.energySpent*r.refundRatio;
   // The same authoritative host gain callback applies the energy cap and returns actual gain.
   const gain=e.host.gainEnergy(u,requested);
   const actual=Number.isFinite(gain)?Math.max(0,Math.min(requested,gain)):0;
   lastCastId=v.castId;lastRequested=requested;lastRefund=actual;
   if(!(actual>0))return;
   procs++;totalRefund+=actual;
   e.host.onEquipmentCue([
    cue('sigil',u,{layer:'ground',duration:.8}),
    cue('converge',u,{layer:'actor',duration:.85}),
    cue('orb',u,{layer:'actor',duration:.85}),
    cue('spark',u,{layer:'actor',duration:.7}),
    cue('ripple',u,{layer:'ground',duration:.6}),
    snd('gather',.5),snd('refund',.5)
   ],'spiritorb_refund',{ownerId:u.id,castId:v.castId,energySpent:v.energySpent,requested,actual});
  }
  return{state:()=>({active:false,readyAt:0,details:{procs,totalRefund,lastRefund,lastRequested,lastCastId}}),cast:()=>false,tick:()=>{},onSkillComplete,
   cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]};
 }
 return{id,version,manifest:def,damageType:'none',create};
}
