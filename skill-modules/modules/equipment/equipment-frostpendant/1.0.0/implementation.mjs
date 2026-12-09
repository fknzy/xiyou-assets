const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
export function createFrostpendantDescriptor(def){const id=def.id,version=def.version,r=def.skill.rules;
 const fx=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:{x:u.x,y:u.y},...more}),snd=()=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-gain',gain:.5});
 function create(){let end=0,readyAt=0,procs=0;const seen=new Set();
 function onSkillComplete(e,u,b){if(!alive(e.owner)||u?.id!==e.owner.id||b?.kind!=='active'||b.successful!==true||b.canceled===true||b.castId==null||seen.has(b.castId))return;seen.add(b.castId);if(e.now<readyAt)return;readyAt=e.now+r.cooldown;end=e.now+r.duration;procs++;e.host.onEquipmentCue([fx('pulse',u,{duration:.6}),snd()],'frostpendant_gain',{targetId:u.id,end,readyAt})}
 const active=(e,u)=>alive(u)&&u.id===e.owner?.id&&e.now<end;
 function onDeath(e,u){if(u.id===e.owner?.id)end=0}
 return{state:()=>({active:end>0,readyAt,details:{end,procs}}),cast:()=>false,tick(e){if(e.now>=end||!alive(e.owner))end=0},onSkillComplete,onDeath,modifiers:(e,u)=>active(e,u)?{attackSpeedBonus:r.attackSpeedBonus,attackSpeedBonusGroup:'frostpendant'}:{},visuals:e=>active(e,e.owner)?[fx('aura',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'actor',duration:end-e.now})]:[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}}
 return{id,version,manifest:def,damageType:'none',create}}
