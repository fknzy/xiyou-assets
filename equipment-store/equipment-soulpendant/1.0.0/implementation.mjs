// 还魂佩 · resolved game HP loss only. Not resurrection, no energy, no RNG.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured;
const point=u=>({x:u.x,y:u.y}),EPS=1e-8;
export function createSoulpendantDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const cue=(name,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,position:point(u),...more});
 const snd=name=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+name,gain:.5});
 function create(){
  let spent=false,amount=0,end=0,absorbedTotal=0,procs=0;
  const own=(e,u)=>e.owner?.id===u?.id;
  const emit=(e,n,c,extra)=>e.host.onEquipmentCue(c,n,extra);
  function expire(e,u,reason){if(amount<=0)return;let cleared=amount;amount=0;end=0;if(alive(u))emit(e,'shield_end',[cue('release',u,{duration:.47}),snd('release')],{reason,remaining:cleared,targetId:u.id})}
  function check(e,u){if(amount>0&&e.now+EPS>=end)expire(e,u,'expired')}
  function beforeHpDamage(e,u,n,packet={}){
   if(!own(e,u)||!alive(u)||spent||!Number.isFinite(n)||n<u.hp||n<=0)return n;
   spent=true;procs++;
   const kept=Math.min(u.hp,r.retainedHp),adjusted=Math.max(0,u.hp-kept);
   amount=u.maxHp*r.shieldMaxHpRatio;end=e.now+r.duration;
   emit(e,'soulpendant_proc',[cue('lotus',u,{duration:.7,layer:'ground'}),cue('ward',u,{duration:.6}),snd('renew')],{targetId:u.id,remainingHp:kept,prevented:n-adjusted,shield:amount,end});
   return adjusted;
  }
  function absorb(e,u,n){
   if(!own(e,u)||!alive(u)||!Number.isFinite(n)||n<=0)return {remaining:n,absorbed:0};
   check(e,u);if(amount<=0)return {remaining:n,absorbed:0};
   let a=Math.min(amount,n);amount-=a;absorbedTotal+=a;
   emit(e,'shield_absorb',[cue('ripple',u,{duration:.33}),snd('absorb')],{targetId:u.id,absorbed:a,remaining:amount});
   if(amount<=EPS){amount=0;end=0;emit(e,'shield_end',[cue('release',u,{duration:.47}),snd('release')],{targetId:u.id,reason:'broken',remaining:0})}
   return {remaining:n-a,absorbed:a}
  }
  function tick(e){if(!alive(e.owner)){amount=0;end=0;return}check(e,e.owner)}
  function onDeath(e,u){if(own(e,u)){amount=0;end=0}}
  function visuals(e){return alive(e.owner)&&amount>0&&e.now+EPS<end?[cue('shield',e.owner,{key:id+':'+e.owner.id,loop:true,layer:'actor',duration:end-e.now,ownerId:e.owner.id})]:[]}
  return{state:()=>({active:amount>0,readyAt:0,details:{spent,shield:amount,shieldEnd:end,absorbedTotal,procs}}),cast:()=>false,beforeHpDamage,absorb,tick,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
