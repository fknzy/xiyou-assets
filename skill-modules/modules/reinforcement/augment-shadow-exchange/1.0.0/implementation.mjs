export const defaults={selectRadius:4,targetHpBelow:.5,casterHpAtLeast:.5,shiftDuration:.4,guardDuration:2,rescuedReduction:.35,casterReduction:.2,cooldown:18};
const alive=u=>!!u&&u.hp>0,ratio=u=>u.maxHp>0?u.hp/u.maxHp:1,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pos=u=>({x:u.x,y:u.y});
const hero=(u,h)=>h.isHero?.(u)??u.kind==='hero';
function canSwap(c,p,h){return h.canSwap?.(c,p,pos(p),pos(c))??(Number.isFinite(c.x)&&Number.isFinite(c.y)&&Number.isFinite(p.x)&&Number.isFinite(p.y))}
export function selectRescue(c,units,rules=defaults,h={}){
 const r={...defaults,...rules};if(!alive(c)||ratio(c)<r.casterHpAtLeast)return null;
 return units.filter(u=>u.id!==c.id&&alive(u)&&u.team===c.team&&hero(u,h)&&ratio(u)<r.targetHpBelow&&dist(c,u)<=r.selectRadius&&canSwap(c,u,h))
 .sort((a,b)=>ratio(a)-ratio(b)||dist(c,a)-dist(c,b)||String(a.id).localeCompare(String(b.id)))[0]??null;
}
export function createShadowExchange(config={}){
 const r={...defaults,...config},state={pending:null,guards:new Map(),readyAt:0};
 function step(now,h={}){
  const q=state.pending;
  if(q&&now+1e-9>=q.end){
   state.pending=null;
   const {caster:c,target:p}=q,t=q.end;
   if(!alive(c)||!alive(p)||ratio(c)<r.casterHpAtLeast||ratio(p)>=r.targetHpBelow||dist(c,p)>r.selectRadius||!canSwap(c,p,h)){h.onAbort?.(q,t,'invalid-before-swap');}
   else{
    const c0=pos(c),p0=pos(p);
    const trySwap=h.swapPositions??((c,p,cTo,pTo)=>{Object.assign(c,cTo);Object.assign(p,pTo);return true});
    if(trySwap(c,p,p0,c0)===true){
     state.guards.set(c.id,{unit:c,end:t+r.guardDuration,reduction:r.casterReduction});
     state.guards.set(p.id,{unit:p,end:t+r.guardDuration,reduction:r.rescuedReduction});
     state.readyAt=t+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
     h.onSwap?.({caster:c,target:p,casterOrigin:c0,targetOrigin:p0,time:t,cooldownReadyAt:state.readyAt},t);
    }else h.onAbort?.(q,t,'atomic-swap-refused');
   }
  }
  for(const [id,g] of state.guards)if(now+1e-9>=g.end||!alive(g.unit)){state.guards.delete(id);h.onGuardEnd?.(g,now)}
 }
 function cast(now,c,units,h={}){
  step(now,h);if(state.pending||now<state.readyAt)return false;
  const p=selectRescue(c,units,r,h);if(!p)return false;
  state.pending={caster:c,target:p,casterOrigin:pos(c),targetOrigin:pos(p),start:now,end:now+r.shiftDuration};h.onStart?.(state.pending,now);return true;
 }
 function modifiers(now,u){const g=state.guards.get(u.id);const reduction=g&&now<g.end&&alive(u)?g.reduction:0;return{damageReduction:reduction,damageTakenMultiplier:1-reduction}}
 return{rules:r,state,cast,step,modifiers};
}
