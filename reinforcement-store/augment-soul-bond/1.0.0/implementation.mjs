export const defaults={selectRadius:4,breakRadius:5,duration:6,share:.3,cooldown:16};
const alive=u=>!!u&&u.hp>0;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function selectPartner(c,units,range=4,isHero=u=>u.kind==='hero'){
 return units.filter(u=>u!==c&&u.id!==c.id&&alive(u)&&u.team===c.team&&isHero(u)&&u.maxHp>0&&dist(c,u)<=range)
 .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||dist(c,a)-dist(c,b)||String(a.id).localeCompare(String(b.id)))[0]??null
}
export function createSoulBond(config={}){
 const r={...defaults,...config},state={bond:null,readyAt:0};
 function finish(now,reason,h={}){const b=state.bond;if(!b)return false;state.bond=null;state.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(b,now,state.readyAt,reason);return true}
 function step(now,h={}){
  const b=state.bond;if(!b)return;
  if(now+1e-9>=b.end)finish(b.end,'expired',h);
  else if(!alive(b.caster)||!alive(b.partner))finish(now,'death',h);
  else if(dist(b.caster,b.partner)>r.breakRadius)finish(now,'distance',h)
 }
 function cast(now,c,units,h={}){
  step(now,h);if(state.bond||now<state.readyAt||!alive(c))return false;
  const p=selectPartner(c,units,r.selectRadius,h.isHero);if(!p)return false;
  state.bond={caster:c,partner:p,start:now,end:now+r.duration};h.onStart?.(state.bond,now);return true;
 }
 // Host must call once after armor, resistance and other mitigation, before HP is deducted.
 // applyResolvedDamage subtracts resolved HP damage directly. Transfer bypasses all further
 // mitigation, split, proc and on-hit processing. Amount is conserved even if a participant dies.
 function resolveDamage(now,target,amount,meta={},h={}){
  if(!alive(target)||!(amount>0)||!Number.isFinite(amount))return{original:0,transferred:0,partner:null};
  step(now,h);
  const b=state.bond,other=b?(target.id===b.caster.id?b.partner:target.id===b.partner.id?b.caster:null):null;
  const transferred=other&&!meta.transferred&&meta.kind!=='soul-bond-transfer'?amount*r.share:0,original=amount-transferred;
  const apply=h.applyResolvedDamage??((u,d)=>{u.hp=Math.max(0,u.hp-d)});
  // Both targets are selected at time of hit: original and transferred portions settle atomically.
  apply(target,original,{...meta,kind:meta.kind??'damage',bondResolved:true});
  if(transferred>0){
   apply(other,transferred,{kind:'soul-bond-transfer',transferred:true,bondResolved:true,source:meta.source});
   h.onTransfer?.({from:target,to:other,total:amount,original,transferred,time:now});
  }
  step(now,h);return{original,transferred,partner:transferred>0?other:null};
 }
 return{rules:r,state,cast,step,resolveDamage};
}
