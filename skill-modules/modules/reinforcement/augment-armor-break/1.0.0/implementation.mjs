export const defaults={bonusMultiplier:.7,vulnerability:.2,vulnerabilityDuration:4,waitDuration:4,cooldown:12};
const EPS=1e-8,live=u=>u&&u.hp>0;
export function createArmorBreak(config={}){
 const r={...defaults,...config},s={pending:null,readyAt:0,marks:new Map()};const seen=new Set();let seq=0;
 function finish(now,h,reason){
  const p=s.pending;if(!p)return;
  s.pending=null;s.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(p,now,s.readyAt,reason)
 }
 function step(now,h={}){
  for(const [id,m] of s.marks)if(now+EPS>=m.until||!live(m.target)){s.marks.delete(id);h.onMarkEnd?.(m,Math.min(now,m.until))}
  if(s.pending&&now+EPS>=s.pending.end)finish(s.pending.end,h,'expired');
 }
 function cast(now,c,h={}){
  step(now,h);if(s.pending||now+EPS<s.readyAt||!live(c))return false;
  s.pending={id:++seq,casterId:c.id,start:now,end:now+r.waitDuration};h.onStart?.(s.pending,c,now);return true
 }
 // host calls only AFTER the triggering attack has been resolved. The raw bonus
 // is physical; host applies armor etc. before modifyPhysicalDamage.
 function onBasicAttack(now,c,target,a,h={}){
  step(now,h);
  if(!a||a.kind!=='basic'||a.success!==true||a.attackId==null||!c||!target||c.team===target.team)return null;
  if(seen.has(a.attackId))return null;seen.add(a.attackId);
  const p=s.pending;
  if(!p||p.casterId!==c.id||!live(c)||!Number.isFinite(c.attack))return null;
  const bonus=c.attack*r.bonusMultiplier,context={type:'armor-break-bonus',damageType:'physical',attackId:a.attackId,castId:p.id,kind:'reinforcement',excludeVulnerability:true};
  if(live(target))h.damage?.(target,bonus,context);
  let mark=null;
  if(live(target)){
   mark={id:p.id,target,from:now,until:now+r.vulnerabilityDuration,excludedAttackId:a.attackId};
   s.marks.set(target.id,mark);h.onMark?.(mark,now)
  }
  const e={caster:c,target,attackId:a.attackId,bonus,mark,point:{x:target.x,y:target.y},time:now};h.onStrike?.(e);finish(now,h,'hit');return e;
 }
 function activeMark(now,target){
  const m=target&&s.marks.get(target.id);return m&&live(target)&&now+EPS>=m.from&&now+EPS<m.until?m:null
 }
 function modifyPhysicalDamage(now,target,postDefenseAmount,event={}){
  const m=activeMark(now,target);
  if(!m||event.damageType!=='physical'||event.excludeVulnerability||event.attackId===m.excludedAttackId||!(postDefenseAmount>0))return postDefenseAmount;
  return postDefenseAmount*(1+r.vulnerability)
 }
 return{rules:r,state:s,cast,step,onBasicAttack,activeMark,modifyPhysicalDamage};
}
