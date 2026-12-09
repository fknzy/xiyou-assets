// Independent fictional game reference mechanic, positions in world grids.
export const defaults={range:4,hpThreshold:.25,charge:.65,attackMultiplier:1.4,missingHpMultiplier:.1,bonusCapMultiplier:.8,cooldown:16,killCooldownMultiplier:.5};
const alive=u=>u&&u.hp>0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createSoulHarvest(config={}){
 const r={...defaults,...config},state={cast:null,readyAt:0};let castId=0,resolving=false;
 function eligible(c,u,h={}){
  return alive(u)&&u.team!==c.team&&!u.isSummon&&!u.isOrdinary&&!!(h.isHero?.(u)??u.isHero)&&u.maxHp>0&&u.hp/u.maxHp<r.hpThreshold&&distance(c,u)<=r.range+1e-8;
 }
 function select(c,current,units,h={}){
  if(eligible(c,current,h))return current;
  return units.filter(u=>eligible(c,u,h)).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.hp-b.hp||String(a.id).localeCompare(String(b.id)))[0]??null
 }
 function cast(now,c,current,units,h={}){
  if(resolving||state.cast||now<state.readyAt||!alive(c))return false;
  const target=select(c,current,units,h);if(!target)return false;
  state.cast={id:++castId,caster:c,target,attack:c.attack,start:now,due:now+r.charge};h.onCharge?.(state.cast,now);return true
 }
 function damageFor(a,target){
  const missing=Math.max(0,target.maxHp-target.hp),base=a.attack*r.attackMultiplier,bonus=Math.min(a.attack*r.bonusCapMultiplier,missing*r.missingHpMultiplier);
  return{base,bonus,total:base+bonus};
 }
 function step(now,h={}){
  let a=state.cast;if(resolving||!a||now<a.due-1e-8)return false;
  let t=a.due,killed=false,reason='hit';state.cast=null;resolving=true;
  try{
   if(!alive(a.caster))reason='caster-dead';
   else if(!alive(a.target))reason='target-dead';
   else if(a.target.team===a.caster.team||distance(a.caster,a.target)>r.range+1e-8)reason='out-of-range';
   else{
    let d=damageFor(a,a.target);h.onStrike?.(a,d,t);
    h.damage?.(a.target,d.total,{type:'soul-harvest',source:a.caster,castId:a.id,base:d.base,bonus:d.bonus,time:t});
    killed=!alive(a.target);if(killed){reason='kill';h.onKill?.(a,t)}
   }
   if(reason!=='hit'&&reason!=='kill')h.onCancel?.(a,t,reason);
   state.readyAt=t+r.cooldown*(killed?r.killCooldownMultiplier:1)*Math.max(0,h.cooldownMultiplier?.()??1);
   h.onEnd?.(a,t,state.readyAt,reason);
  }finally{resolving=false}
  return true
 }
 return{rules:r,state,eligible,select,cast,damageFor,step}
}
