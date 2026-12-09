export const defaults={radius:2.5,maxHeroes:3,duration:5,requiredAttacks:3,damageMultiplier:.8,cooldown:14};
const live=u=>!!u&&u.hp>0,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const isHero=(u,h)=>h.isHero?h.isHero(u):u.isHero===true;
export function selectDrummers(caster,units,r,host={}){
 const list=[...new Map([caster,...units].map(u=>[u.id,u])).values()];
 return list.filter(u=>live(u)&&isHero(u,host)&&u.team===caster.team&&dist(u,caster)<=r.radius+1e-8)
 .sort((a,b)=>(b.attackSpeed??0)-(a.attackSpeed??0)||dist(a,caster)-dist(b,caster)||String(a.id).localeCompare(String(b.id))).slice(0,r.maxHeroes);
}
export function createWarDrum(config={}){
 const r={...defaults,...config},state={buff:null,readyAt:0};
 function end(now,h,reason){const b=state.buff;if(!b)return;state.buff=null;state.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(b,now,state.readyAt,reason)}
 function step(now,units,h={}){
  let b=state.buff;if(!b)return;
  if(now>=b.end-1e-8){end(b.end,h,'expired');return}
  for(let m of b.marks.values())if(!m.done){let u=units.find(u=>u.id===m.heroId);if(!live(u)){m.done=true;m.reason='dead';h.onMarkEnd?.(m,u,now,'dead')}}
  if([...b.marks.values()].every(m=>m.done))end(now,h,'allResolved');
 }
 function cast(now,caster,units,h={}){
  if(state.buff||now<state.readyAt||!live(caster)||!isHero(caster,h))return false;
  const targets=selectDrummers(caster,units,r,h);if(!targets.length)return false;
  const b={start:now,end:now+r.duration,attack:Math.max(0,caster.attack||0),casterId:caster.id,team:caster.team,marks:new Map(targets.map(u=>[u.id,{heroId:u.id,count:0,done:false,seen:new Set()}]))};state.buff=b;
  h.onStart?.(b,targets,caster,now);return true;
 }
 function onBasicAttack(now,attacker,target,event,units,h={}){
  if(!event||event.kind!=='basic'||event.successful!==true||event.attackId==null)return null;
  step(now,units,h);let b=state.buff;
  if(!b||!live(attacker)||!target||attacker.team!==b.team||target.team===b.team)return null;
  let m=b.marks.get(attacker.id);if(!m||m.done||m.seen.has(event.attackId))return null;
  m.seen.add(event.attackId);m.count++;h.onBeat?.(m,attacker,target,now);
  if(m.count<r.requiredAttacks)return {count:m.count,triggered:false};
  m.done=true;m.reason='triggered';let amount=b.attack*r.damageMultiplier;
  const packet={type:'war-drum-bonus',sourceId:b.casterId,attackerId:attacker.id,targetId:target.id,attackId:event.attackId,amount,kind:'reinforcement'};
  if(live(target)&&amount>0){if(h.damage)h.damage(target,amount,packet);else target.hp=Math.max(0,target.hp-amount)}
  h.onProc?.(m,attacker,target,now,amount);h.onMarkEnd?.(m,attacker,now,'triggered');
  if([...b.marks.values()].every(mark=>mark.done))end(now,h,'allResolved');
  return {count:m.count,triggered:true,amount};
 }
 return{rules:r,state,cast,step,onBasicAttack};
}
