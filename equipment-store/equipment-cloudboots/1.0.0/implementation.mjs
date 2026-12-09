// 流云履：实际已提交的移动距离，充满后仅存储一次普攻奖励。
const EPS=1e-6,alive=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured&&Number.isFinite(u.x)&&Number.isFinite(u.y);
const point=u=>({x:u.x,y:u.y}),finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createCloudbootsDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let accumulated=0,charged=false,lastPosition=null,procs=0,actualDamage=0;const seen=new Set();
  const emit=(e,n,c,extra)=>e.host.onEquipmentCue(c,n,extra);
  function clear(){accumulated=0;charged=false;lastPosition=null}
  function addDistance(e,u,n){
   if(!(n>EPS)||charged)return;
   accumulated=Math.min(r.distanceThreshold,accumulated+n);
   if(accumulated+EPS>=r.distanceThreshold){accumulated=r.distanceThreshold;charged=true;emit(e,'cloudboots_charged',[cue('gather',u,{duration:.5,layer:'ground'}),snd('ready')],{distance:accumulated})}
  }
  function tick(e){
   let u=e.owner;if(!alive(u)){clear();return}
   if(!lastPosition){lastPosition=point(u);return}
   let n=distance(lastPosition,u);lastPosition=point(u);addDistance(e,u,n)
  }
  function onMove(e,u,m){
   if(u?.id!==e.owner?.id||!alive(e.owner)||!finite(m?.from)||!finite(m?.to))return;
   const length=distance(m.from,m.to);if(length<=EPS)return;
   // Move hook is called immediately after the actual commit; tick sees the same destination and adds zero.
   // A prior sampled endpoint identical to destination means this event was already reflected, not new displacement.
   if(lastPosition&&distance(lastPosition,m.to)<=EPS)return;
   if(lastPosition&&distance(lastPosition,m.from)>EPS)addDistance(e,e.owner,distance(lastPosition,m.from));
   lastPosition=point(m.to);addDistance(e,e.owner,length)
  }
  function onBasicAttack(e,c,t,b){
   if(!alive(e.owner)||c?.id!==e.owner.id||!t||t.team===c.team||b?.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId))return;
   seen.add(b.attackId);if(!charged)return;
   charged=false;accumulated=0;procs++;
   const atk=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   let amount=Math.max(0,Number.isFinite(atk)?atk*r.damageMultiplier:0);
   emit(e,'cloudboots_proc',[cue('surge',c,{duration:.45,layer:'ground'}),snd('strike')],{attackId:b.attackId,targetId:t.id,amount});
   if(!alive(t)||amount<=0)return;
   const before=t.hp,result=e.host.damage(t,amount,{damageType:'physical',critical:false,triggerBasicAttack:false,sourceAttackId:b.attackId,kind:'equipment-cloudboots'});
   actualDamage+=Math.max(0,Number.isFinite(result)?result:before-t.hp);
   emit(e,'cloudboots_hit',[cue('impact',t,{duration:.4,layer:'actor'})],{targetId:t.id,amount})
  }
  function onDeath(e,u){if(u?.id===e.owner?.id)clear()}
  const visuals=e=>alive(e.owner)&&(charged||accumulated>EPS)?[cue(charged?'ready':'trail',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'ground',progress:accumulated/r.distanceThreshold})]:[];
  return{state:()=>({active:false,readyAt:0,details:{accumulated,charged,procs,lastPosition,actualDamage}}),cast:()=>false,tick,onMove,onBasicAttack,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'physical',create}
}
