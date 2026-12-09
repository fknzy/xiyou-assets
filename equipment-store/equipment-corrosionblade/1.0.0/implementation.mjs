const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cmp=(a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0;
export function createShredDescriptor(def){
 const {id,version,type}=def,equip=type==='equipment',r=equip?def.skill.rules:def.rules,group=equip?'equipment-corrosionblade':'augment-shatterseal';
 const assetNamespace=equip?'equipment':'reinforcement',ids=equip?{equipmentId:id}:{skillId:id};
 const fx=(n,u,extra={})=>({kind:'fx',assetNamespace,...ids,version,assetId:id+'-'+n,position:{x:u.x,y:u.y},...extra});
 const sound=n=>({kind:'sound',assetNamespace,...ids,version,assetId:id+'-'+n,gain:.46});
 function create(){
  const marks=new Map(),seen=new Set();let readyAt=0,applications=0;
  function active(e,t){const m=t&&marks.get(t.id);return alive(t)&&m&&e.now<m.end?m:null}
  function apply(e,c,t){
   const old=active(e,t),stacks=equip?Math.min(r.maxStacks,(old?.stacks??0)+1):1;
   const m={id:'armor-shred:'+group+':'+c.id+':'+t.id,statusId:'armorShred',armorShredGroup:group,armorShredPct:equip?stacks*r.perStack:r.reduction,sourceId:c.id,targetId:t.id,stacks,end:e.now+r.duration,dispellable:true,script:true,debuff:true};
   marks.set(t.id,m);applications++;
   e.host.onShredCue([fx('impact',t,{duration:.45,layer:'actor'}),sound('impact')],'armorShred',{targetId:t.id,stacks,end:m.end,armorShredPct:m.armorShredPct});return m
  }
  function onBasicAttack(e,c,t,b){
   if(!equip||!alive(e.owner)||c?.id!==e.owner.id||!alive(t)||c.team===t.team||b?.kind!=='basic'||b.successful!==true||b.attackId==null||b.sourceNamespace==='equipment'||b.triggerBasicAttack===false||seen.has(b.attackId))return;
   seen.add(b.attackId);apply(e,c,t)
  }
  function cast(e,t){
   const c=e.owner;if(equip||!alive(c)||e.now<readyAt)return false;
   const eligible=u=>alive(u)&&u.team!==c.team&&distance(c,u)<=r.range+1e-8;
   if(!eligible(t))t=e.units.filter(eligible).sort((a,b)=>distance(c,a)-distance(c,b)||cmp(a,b))[0];
   if(!eligible(t))return false;
   e.host.onShredCue([fx('cast',c,{duration:.45}),sound('cast')],'armorShredCast',{targetId:t.id});apply(e,c,t);
   readyAt=e.now+r.cooldown*Math.max(0,e.host.cooldownMultiplier?.()??1);return true
  }
  function clear(e,t,m,reason){marks.delete(m.targetId);if(t)e.host.onShredCue([fx('expire',t,{duration:.45})],reason,{targetId:t.id});return true}
  function tick(e){for(const [id,m] of marks){const t=e.units.find(u=>u.id===id);if(!alive(t)||e.now>=m.end)clear(e,t,m,'armorShredExpired')}}
  function debuffs(e,t){const m=active(e,t);return m?[{...m}]:[]}
  function removeDebuff(e,t,key){let m=active(e,t);return m?.id===key?clear(e,t,m,'armorShredDispelled'):false}
  function onDeath(e,u){marks.delete(u.id)}
  function visuals(e){return [...marks.values()].flatMap(m=>{const t=e.units.find(u=>u.id===m.targetId);return active(e,t)?[fx('mark',t,{loop:true,ownerId:t.id,key:m.id,layer:'actor',duration:Math.max(0,m.end-e.now)})]:[]})}
  return{state:()=>({readyAt,active:false,details:{applications,marks:[...marks.values()].map(m=>({...m}))}}),cast,onBasicAttack,tick,debuffs,removeDebuff,onDeath,visuals,cues:(name,args)=>name==='onShredCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create,hostRequirements:[]}
}
