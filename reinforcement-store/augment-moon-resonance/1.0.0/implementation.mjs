export const defaults={radius:1.6,duration:4,shieldRatio:.3,shieldCapMultiplier:.8,cooldown:16};
const live=u=>!!u&&u.hp>0,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),isHero=(u,h)=>h.isHero?h.isHero(u):u.isHero===true;
export function createMoonResonance(config={}){
 const r={...defaults,...config},state={field:null,readyAt:0};
 function cast(now,caster,target,h={}){
  if(state.field||now<state.readyAt||!live(caster)||!live(target)||caster.team===target.team||!isHero(caster,h))return false;
  const field={start:now,end:now+r.duration,center:{x:target.x,y:target.y},team:caster.team,casterId:caster.id,cap:Math.max(0,caster.attack||0)*r.shieldCapMultiplier,shields:new Map(),seen:new Map(),totalGranted:0,totalAbsorbed:0};state.field=field;h.onStart?.(field,target,caster,now);return true;
 }
 function step(now,units=[],h={}){
  const f=state.field;if(!f)return;
  if(now>=f.end-1e-8){state.field=null;state.readyAt=f.end+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(f,f.end,state.readyAt);return}
  const lookup=new Map(units.map(u=>[u.id,u]));for(const [id,n] of f.shields)if(lookup.has(id)&&!live(lookup.get(id))){f.shields.delete(id);h.onShieldLost?.(lookup.get(id),n,now,'death')}
 }
 function inField(u,h={}){const f=state.field;return !!f&&live(u)&&u.team===f.team&&isHero(u,h)&&dist(u,f.center)<=r.radius+1e-8}
 function shieldOf(unit){return state.field?.shields.get(unit.id)??0}
 // Call only after host settles a real heal, with actual HP restored (not nominal).
 function onHeal(now,target,event,h={}){
  if(!event||event.kind!=='heal'||event.healId==null||!Number.isFinite(event.effectiveHealing)||event.effectiveHealing<=0)return 0;
  step(now,[target],h);const f=state.field;if(!f||!target)return 0;
  let ids=f.seen.get(target.id);if(!ids){ids=new Set();f.seen.set(target.id,ids)}if(ids.has(event.healId))return 0;ids.add(event.healId);
  if(!inField(target,h))return 0;
  let old=shieldOf(target),gain=Math.min(event.effectiveHealing*r.shieldRatio,Math.max(0,f.cap-old));if(gain<=0)return 0;
  f.shields.set(target.id,old+gain);f.totalGranted+=gain;h.onShieldGain?.(target,gain,old+gain,now,event,f);return gain;
 }
 // Call after damage mitigation and before health reduction; return damage left for HP.
 function absorb(now,target,damage,h={}){
  step(now,[target],h);const f=state.field,n=Math.max(0,Number.isFinite(damage)?damage:0);
  if(!f||!live(target)||n===0)return {absorbed:0,remaining:n};
  const old=shieldOf(target),used=Math.min(old,n);
  if(used>0){const left=old-used;if(left>1e-8)f.shields.set(target.id,left);else f.shields.delete(target.id);f.totalAbsorbed+=used;h.onAbsorb?.(target,used,left,now,f)}
  return {absorbed:used,remaining:n-used};
 }
 return{rules:r,state,cast,step,inField,shieldOf,onHeal,absorb};
}
