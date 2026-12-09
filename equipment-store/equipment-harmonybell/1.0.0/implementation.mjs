// 同心铃：真实成功普攻事件驱动；不依赖目标连续性、无主动释放。
const EPS=1e-8,alive=u=>!!u&&u.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const order=(a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0;
export function createHarmonybellDescriptor(def){
 const id=def.id,version=def.version,r=def.skill.rules;
 const cue=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more});
 const snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let count=0,procs=0,totalHealing=0,lastTargetId=null,lastSelfHeal=0,lastAllyHeal=0;
  const seen=new Set();
  const emit=(e,n,cs,extra)=>e.host.onEquipmentCue(cs,n,extra);
  function onBasicAttack(e,c,t,b){
   if(!alive(e.owner)||c?.id!==e.owner.id||!t||c.team===t.team||b?.kind!=='basic'||b.successful!==true||b.attackId==null||seen.has(b.attackId))return;
   seen.add(b.attackId);
   count++;
   if(count<r.hitCount){emit(e,'harmony_charge',[cue('charge',c,{duration:.4}),snd('charge')],{count});return}
   count=0;procs++;
   const atk=Number.isFinite(b.attackSnapshot)&&b.attackSnapshot>=0?b.attackSnapshot:c.attack;
   const planned=Math.max(0,Number.isFinite(atk)?atk*r.healMultiplier:0);
   const ally=e.units.filter(u=>u.id!==c.id&&u.team===c.team&&alive(u)&&e.host.isHero(u)&&u.maxHp>0&&u.hp<u.maxHp&&distance(c,u)<=r.radius+EPS)
      .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||order(a.id,b.id))[0];
   const cs=[cue('pulse',c,{duration:.8,layer:'ground'}),snd('ring')];
   if(ally){const a=point(c),b=point(ally);cs.push(cue('tether',{x:(a.x+b.x)/2,y:(a.y+b.y)/2},{from:a,to:b,fit:'segment',angle:Math.atan2(b.y-a.y,b.x-a.x),duration:.6,layer:'actor'}))}
   emit(e,'harmony_proc',cs,{targetId:ally?.id??null,planned});
   const heal=u=>{
    if(!alive(u)||planned<=0||u.hp>=u.maxHp)return 0;
    const before=u.hp,requested=Math.min(planned,u.maxHp-u.hp);
    const result=e.host.heal(u,requested,{kind:'equipment-harmonybell',sourceAttackId:b.attackId,triggerBasicAttack:false});
    const actual=Math.max(0,Math.min(requested,Number.isFinite(result)?result:u.hp-before));
    if(actual>0)emit(e,'harmony_heal',[cue('heal',u,{duration:.65}),snd('heal')],{targetId:u.id,amount:actual});
    return actual;
   };
   lastSelfHeal=heal(c);
   lastAllyHeal=ally?heal(ally):0;
   lastTargetId=ally?.id??null;
   totalHealing+=lastSelfHeal+lastAllyHeal;
  }
  function tick(e){if(!alive(e.owner))count=0}
  function onDeath(e,u){if(u.id===e.owner?.id)count=0}
  const visuals=e=>alive(e.owner)&&count>0?[cue('chime',e.owner,{loop:true,key:id+':'+e.owner.id,ownerId:e.owner.id,layer:'actor',progress:count/r.hitCount})]:[];
  return{state:()=>({active:false,readyAt:0,details:{count,procs,totalHealing,lastTargetId,lastSelfHeal,lastAllyHeal}}),cast:()=>false,tick,onBasicAttack,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
