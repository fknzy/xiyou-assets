const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
export function createTidehalberdDescriptor(def){const {id,version}=def,r=def.skill.rules,fx=(n,u,opts={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:{x:u.x,y:u.y},...opts}),sound=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){const seen=new Set();let count=0,procs=0,total=0;
 function onBasicAttack(e,c,t,b){if(!alive(e.owner)||c.id!==e.owner.id||!t||c.team===t.team||b.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId)||b.sourceNamespace==='equipment'||b.triggerBasicAttack===false)return;seen.add(b.attackId);count++;
 if(count<r.hitCount){e.host.onEquipmentCue([fx('charge',c,{duration:.35})],'tidehalberd_charge',{count});return}count=0;
 if(!alive(t)||!Number.isFinite(t.maxHp)||t.maxHp<=0)return;const amount=t.maxHp*r.maxHpRatio;procs++;
 const actual=e.host.damage(t,amount,{damageType:'true',critical:false,triggerBasicAttack:false,sourceAttackId:b.attackId,kind:'equipment-tidehalberd'});total+=Number.isFinite(actual)?Math.max(0,actual):0;
 e.host.onEquipmentCue([fx('wave',t,{duration:.6,angle:Math.atan2(t.y-c.y,t.x-c.x)}),fx('impact',t,{duration:.4}),sound('impact')],'tidehalberd_proc',{targetId:t.id,amount,actual})}
 function onDeath(e,u){if(u.id===e.owner?.id)count=0}function tick(e){if(!alive(e.owner))count=0}
 return{state:()=>({active:false,readyAt:0,details:{count,procs,total}}),cast:()=>false,tick,onDeath,onBasicAttack,visuals:()=>[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'true',create}
}
