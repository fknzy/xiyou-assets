// 噬魂刃 · lifesteal is calculated exclusively from the authoritative actual basic-hit HP loss.
const alive=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured,pt=u=>({x:u.x,y:u.y});
export function createSoulbladeDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:pt(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  const seen=new Set();let procs=0,totalHealing=0,lastHeal=0,lastActualDamage=0;
  function onBasicAttack(e,c,t,b){
   if(!alive(e.owner)||c?.id!==e.owner.id||!t||t.team===c.team||b?.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId))return;
   seen.add(b.attackId);lastHeal=0;
   lastActualDamage=Number.isFinite(b.actualHealthDamage)&&b.actualHealthDamage>0?b.actualHealthDamage:0;
   if(lastActualDamage<=0||c.hp>=c.maxHp)return;
   const n=Math.min(c.maxHp-c.hp,lastActualDamage*r.lifestealRatio);
   const before=c.hp,v=e.host.heal(c,n,{kind:'equipment-soulblade',sourceAttackId:b.attackId,triggerBasicAttack:false});
   const actual=Math.max(0,Math.min(n,Number.isFinite(v)?v:c.hp-before));
   if(actual<=0)return;
   procs++;lastHeal=actual;totalHealing+=actual;
   const a=pt(t),z=pt(c);
   e.host.onEquipmentCue([cue('extract',t,{duration:.4}),cue('siphon',{x:(a.x+z.x)/2,y:(a.y+z.y)/2},{duration:.6,from:a,to:z,fit:'segment',angle:Math.atan2(z.y-a.y,z.x-a.x)}),cue('restore',c,{duration:.65}),snd('drain')],'soulblade_heal',{amount:actual,actualHealthDamage:lastActualDamage,targetId:c.id,sourceAttackId:b.attackId});
  }
  return{state:()=>({active:false,readyAt:0,details:{procs,totalHealing,lastHeal,lastActualDamage}}),cast:()=>false,tick:()=>{},onBasicAttack,onDeath:()=>{},visuals:()=>[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
