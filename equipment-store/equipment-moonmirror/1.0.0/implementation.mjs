// 月华镜 · effective healing feeds a distinct, expiring shield.
const alive=u=>u?.hp>0&&!u.banished&&!u.waitingForSpace&&!u.captured,EPS=1e-8;
const point=u=>({x:u.x,y:u.y});
export function createMoonmirrorDescriptor(def){
 const r=def.skill.rules,id=def.id,version=def.version;
 const fx=(n,u,more={})=>({kind:'fx',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,position:point(u),...more}),snd=n=>({kind:'sound',assetNamespace:'equipment',equipmentId:id,version,assetId:id+'-'+n,gain:.5});
 function create(){
  let amount=0,end=0,absorbedTotal=0,procs=0,generated=0;const seen=new Set();
  const own=(e,u)=>e.owner?.id===u?.id;
  const emit=(e,n,c,x)=>e.host.onEquipmentCue(c,n,x);
  function clear(e,u,reason){const old=amount;amount=0;end=0;if(old>0&&alive(u))emit(e,'mirror_end',[fx('dissolve',u,{duration:.5}),snd('release')],{targetId:u.id,remaining:old,reason})}
  function check(e,u){if(amount>0&&e.now+EPS>=end)clear(e,u,'expired');amount=Math.min(amount,Math.max(0,u.maxHp*r.maxHpCapRatio))}
  function onHeal(e,u,b){
   if(!own(e,u)||!alive(u)||!Number.isFinite(b?.effectiveHealing)||b.effectiveHealing<=0||b.healId==null||seen.has(b.healId))return;
   seen.add(b.healId);check(e,u);const old=amount,cap=Math.max(0,u.maxHp*r.maxHpCapRatio);amount=Math.min(cap,old+b.effectiveHealing*r.healConversionRatio);end=e.now+r.duration;procs++;generated+=amount-old;
   emit(e,'moonmirror_gain',[fx('moonrise',u,{duration:.6,layer:'ground'}),fx('prism',u,{duration:.5}),snd('gain')],{targetId:u.id,healId:b.healId,effectiveHealing:b.effectiveHealing,added:amount-old,shield:amount,end});
  }
  function absorb(e,u,n){if(!own(e,u)||!alive(u)||!Number.isFinite(n)||n<=0)return{remaining:n,absorbed:0};check(e,u);const a=Math.min(n,amount);if(a<=0)return{remaining:n,absorbed:0};amount-=a;absorbedTotal+=a;emit(e,'mirror_absorb',[fx('ripple',u,{duration:.33}),snd('absorb')],{targetId:u.id,absorbed:a,remaining:amount});
   if(amount<=EPS){amount=0;end=0;emit(e,'mirror_end',[fx('dissolve',u,{duration:.5}),snd('release')],{targetId:u.id,remaining:0,reason:'broken'})}return{remaining:n-a,absorbed:a}}
  function tick(e){if(alive(e.owner))check(e,e.owner);else{amount=0;end=0}}
  function onDeath(e,u){if(own(e,u)){amount=0;end=0}}
  function visuals(e){return alive(e.owner)&&amount>0&&e.now+EPS<end?[fx('mirror-shield',e.owner,{key:id+':'+e.owner.id,ownerId:e.owner.id,loop:true,layer:'actor',duration:end-e.now})]:[]}
  return{state:()=>({active:amount>0,readyAt:0,details:{shield:amount,shieldEnd:end,procs,generated,absorbedTotal}}),cast:()=>false,onHeal,absorb,tick,onDeath,visuals,cues:(name,args)=>name==='onEquipmentCue'?args[0]:[]}
 }
 return{id,version,manifest:def,damageType:'none',create}
}
