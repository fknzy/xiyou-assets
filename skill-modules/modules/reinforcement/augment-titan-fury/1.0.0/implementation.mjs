/** 巨神战意: 独立参考机制。宿主提供真实普攻事件以及已决定的暴击倍率。世界格坐标。 */
export const defaultRules={duration:6,cooldown:15,modelScale:1.5,attackSpeedBonus:.35,criticalChanceBonus:.20,coneAngleDegrees:120,coneRadius:2,splashMultiplier:.30};
const EPS=1e-7,finite=Number.isFinite,alive=u=>u?.hp>0&&!u.banished;
export function coneContains(origin,facing,target,rules=defaultRules){
 let dx=target.x-origin.x,dy=target.y-origin.y,d=Math.hypot(dx,dy);if(d>rules.coneRadius+EPS)return false;if(d<EPS)return true;
 return (dx*Math.cos(facing)+dy*Math.sin(facing))/d>=Math.cos(rules.coneAngleDegrees*Math.PI/360)-EPS;
}
export function createTitanFury(config=defaultRules){
 const r={...defaultRules,...config};if(![r.duration,r.cooldown,r.modelScale,r.coneRadius].every(x=>finite(x)&&x>0)||!finite(r.coneAngleDegrees)||r.coneAngleDegrees<=0||r.coneAngleDegrees>360||![r.attackSpeedBonus,r.criticalChanceBonus,r.splashMultiplier].every(x=>finite(x)&&x>=0))throw Error('Invalid rules');
 const state={rules:r,buff:null,readyAt:0,lastTime:-Infinity};
 const normal={attackSpeedBonus:0,criticalChanceBonus:0,modelScale:1};
 function clock(t){if(!finite(t)||t+EPS<state.lastTime)throw Error('Clock must be monotonic');state.lastTime=t}
 function cast(now,caster,host={}){
  clock(now);if(state.buff||now+EPS<state.readyAt||!alive(caster))return null;
  const b={casterId:caster.id,start:now,end:now+r.duration,attacks:new Set()};state.buff=b;host.onBuffStart?.(b,caster);return b;
 }
 function active(unit,now){let b=state.buff;return !!(b&&unit?.id===b.casterId&&alive(unit)&&now>=b.start-EPS&&now<b.end-EPS)}
 function modifiers(unit,now){return active(unit,now)?{attackSpeedBonus:r.attackSpeedBonus,criticalChanceBonus:r.criticalChanceBonus,modelScale:r.modelScale}:normal}
 function critChance(unit,now,base=unit.critChance??0){return Math.max(0,Math.min(1,base+modifiers(unit,now).criticalChanceBonus))}
 function update(now,units,host={}){
  clock(now);let b=state.buff;if(!b)return;const caster=units.find(u=>u.id===b.casterId);
  if(now+EPS<b.end&&alive(caster))return;
  const end=Math.min(now,b.end),mult=host.cooldownMultiplier?.(b.casterId,end)??1;if(!finite(mult)||mult<0)throw Error('Invalid cooldown multiplier');
  state.buff=null;state.readyAt=end+r.cooldown*mult;host.onBuffEnd?.(b,end,state.readyAt,caster);
 }
 function onBasicAttack(now,caster,primary,units,attack,host={}){
  // Called once from successful basic attack resolution (never from skill splash damage).
  // The same primary crit roll is shared across all secondary targets. No re-roll, no recursion.
  clock(now);if(!active(caster,now)||!primary||attack?.kind!=='basic'||attack.attackId==null)return [];
  const b=state.buff;if(b.attacks.has(attack.attackId))return [];b.attacks.add(attack.attackId);
  let angle=finite(attack.facing)?attack.facing:Math.atan2(primary.y-caster.y,primary.x-caster.x);
  let critical=attack.critical===true;let multiplier=critical?attack.criticalMultiplier:1;
  if(!finite(multiplier)||multiplier<1)throw Error('Host must provide actual critical multiplier when critical');
  const amount=caster.attack*r.splashMultiplier*multiplier,targets=units.filter(u=>u.id!==primary.id&&u.id!==caster.id&&u.team!==caster.team&&alive(u)&&coneContains(caster,angle,u,r));
  const damage=host.damage??((u,n)=>{u.hp=Math.max(0,u.hp-n)});
  host.onCone?.({origin:{x:caster.x,y:caster.y},angle,time:now,critical,primaryId:primary.id,targets:targets.map(u=>u.id)});
  for(const u of targets){damage(u,amount,{casterId:caster.id,sourceAttackId:attack.attackId,critical,kind:'reinforcement_splash',triggerBasicAttack:false},now);host.onSplash?.(u,amount,critical,now)}
  return targets.map(u=>({id:u.id,amount,critical}));
 }
 return {state,cast,active,modifiers,critChance,update,onBasicAttack};
}

