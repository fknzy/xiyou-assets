// 破军戟: execution damage relies on the pre-basic-hit HP snapshot, never the post-hit value.
const valid=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y});
export function createBreakhalberdDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const fx=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=name=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain:.54});
 function create(){
  let seen=new Set(),procs=0,damage=0;
  function onBasicAttack(e,c,t,b){
   if(!valid(e.owner)||!c||c.id!==e.owner.id||!t||t.team===c.team||b.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId)||b.sourceType==='equipment'||b.isEquipment===true)return;
   seen.add(b.attackId);
   if(!valid(t)||!Number.isFinite(t.maxHp)||t.maxHp<=0)return;
   // Only legacy hosts without a pre-hit snapshot may fall back to current HP.
   const prior=b.targetHpBefore==null?t.hp:b.targetHpBefore;
   if(!Number.isFinite(prior)||prior<=0||prior>=r.thresholdRatio*t.maxHp)return;
   const a=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   if(!Number.isFinite(a)||a<=0)return;
   const n=a*r.extraMultiplier;
   procs++;damage+=n;
   let angle=Math.atan2(t.y-c.y,t.x-c.x);
   e.host.damage(t,n,{damageType:'physical',critical:false,triggerBasicAttack:false,sourceAttackId:b.attackId,kind:'equipment-breakhalberd'});
   e.host.onEquipmentCue([fx('edge',c,{duration:.4,angle}),fx('slash',t,{duration:.5,angle}),fx('fracture',t,{duration:.43,angle}),snd('cleave')],'breakhalberd_proc',{targetId:t.id,amount:n,priorHp:prior,threshold:t.maxHp*r.thresholdRatio});
  }
  return{state:()=>({active:false,readyAt:0,details:{procs,damage}}),cast:()=>false,tick:()=>{},onBasicAttack,visuals:()=>[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'physical',create}
}
