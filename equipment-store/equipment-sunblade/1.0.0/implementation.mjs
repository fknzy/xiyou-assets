const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
export function createSunbladeDescriptor(def){const {id,version}=def,r=def.skill.rules,fx=(n,u,opts={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:{x:u.x,y:u.y},...opts}),sound=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.45});
 function create(){const seen=new Set();let stacks=0;
 function onBasicAttack(e,c,t,b){if(!alive(e.owner)||c.id!==e.owner.id||!t||c.team===t.team||b.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId)||b.sourceNamespace==='equipment'||b.triggerBasicAttack===false)return;seen.add(b.attackId);
 if(stacks<r.maxStacks){stacks++;e.host.onEquipmentCue([fx(stacks===r.maxStacks?'max':'charge',c,{duration:.4}),sound(stacks===r.maxStacks?'max':'charge')],'sunblade_stack',{stacks,attackSpeedBonus:stacks*r.bonusPerStack})}}
 function onDeath(e,u){if(u.id===e.owner?.id)stacks=0}
 function tick(e){if(!alive(e.owner))stacks=0}
 return{state:()=>({active:false,readyAt:0,details:{stacks}}),cast:()=>false,tick,onDeath,onBasicAttack,modifiers:(e,u)=>alive(u)&&u.id===e.owner?.id?{attackSpeedBonus:stacks*r.bonusPerStack}:{},visuals:e=>alive(e.owner)&&stacks>0?[fx('aura',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'actor'})]:[],cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
