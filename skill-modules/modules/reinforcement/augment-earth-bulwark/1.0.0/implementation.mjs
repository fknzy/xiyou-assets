export const defaults={duration:5,shieldMaxHpRatio:.2,radius:1.8,baseDamageMultiplier:.5,absorbedDamageMultiplier:.4,absorbedBonusCapAttackMultiplier:1,slow:.35,slowDuration:2,cooldown:15};
export function inRadius(a,b,r){return Math.hypot(a.x-b.x,a.y-b.y)<=r+1e-9}
export function createEarthBulwark(config={}){
 const r={...defaults,...config};
 const state={shield:null,readyAt:0,slows:new Map()};let castId=0;
 const alive=u=>!!u&&u.hp>0;
 function end(now,caster,units,h={},reason='expired'){
  const shield=state.shield;if(!shield)return false;
  state.shield=null;state.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onEnd?.({reason,shield,time:now,readyAt:state.readyAt},caster);
  if(!alive(caster)||reason==='death'||shield.absorbed<=0)return true;
  const attack=Math.max(0,Number(caster.attack)||0);
  const bonus=Math.min(shield.absorbed*r.absorbedDamageMultiplier,attack*r.absorbedBonusCapAttackMultiplier);
  const damage=attack*r.baseDamageMultiplier+bonus;
  const targets=units.filter(u=>alive(u)&&u.team!==caster.team&&inRadius(caster,u,r.radius));
  h.onQuake?.({center:{x:caster.x,y:caster.y},radius:r.radius,damage,bonus,absorbed:shield.absorbed,reason,time:now,targets},caster);
  for(const u of targets){
   h.damage?.(u,damage,{type:'earth-bulwark',castId:shield.id,source:caster});
   if(alive(u)){state.slows.set(u.id,{unit:u,until:now+r.slowDuration});h.onSlow?.(u,now,now+r.slowDuration)}
  }
  return true;
 }
 function tick(now,caster,units=[],h={}){
  for(const [id,s] of state.slows)if(now>=s.until||!alive(s.unit)){state.slows.delete(id);h.onSlowEnd?.(s.unit,now)}
  if(state.shield&&!alive(caster))end(now,caster,units,h,'death');
  else if(state.shield&&now>=state.shield.end)end(state.shield.end,caster,units,h,'expired');
 }
 function cast(now,caster,units=[],h={}){
  tick(now,caster,units,h);
  if(!alive(caster)||state.shield||now<state.readyAt||!(caster.maxHp>0))return false;
  const amount=caster.maxHp*r.shieldMaxHpRatio;
  state.shield={id:++castId,start:now,end:now+r.duration,capacity:amount,remaining:amount,absorbed:0};
  h.onStart?.(state.shield,caster,now);return true;
 }
 // damage is already final post-resistance, post-other damage reduction damage, before this shield.
 // host.applyHpDamage MUST synchronously apply overflow exactly once and update caster.hp before return.
 function receiveDamage(now,caster,damage,units=[],h={}){
  tick(now,caster,units,h);
  const amount=Math.max(0,Number(damage)||0);const shield=state.shield;
  if(!alive(caster)||amount===0)return{absorbed:0,hpDamage:0};
  const absorbed=shield?Math.min(amount,shield.remaining):0;
  const hpDamage=amount-absorbed;
  if(shield){shield.remaining-=absorbed;shield.absorbed+=absorbed;
   if(absorbed>0)h.onAbsorb?.({time:now,absorbed,hpDamage,remaining:shield.remaining,total:shield.absorbed},caster);
  }
  if(hpDamage>0){if(h.applyHpDamage)h.applyHpDamage(caster,hpDamage);else caster.hp=Math.max(0,caster.hp-hpDamage)}
  if(shield&&state.shield===shield){
   if(!alive(caster))end(now,caster,units,h,'death');
   else if(shield.remaining<=1e-9)end(now,caster,units,h,'broken');
  }
  return{absorbed,hpDamage};
 }
 function modifiers(now,u){const s=state.slows.get(u.id);return{moveSpeedMultiplier:alive(u)&&s&&now<s.until?1-r.slow:1}}
 return{rules:r,state,cast,tick,receiveDamage,modifiers};
}
