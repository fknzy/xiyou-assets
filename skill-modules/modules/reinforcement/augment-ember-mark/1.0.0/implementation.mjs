// Fictional game skill, world-grid positions, monotonic seconds.
export const defaults={duration:5,tickInterval:1,damageMultiplier:.15,burstRadius:1.2,burstMultiplier:.5,maxTransfers:2,cooldown:14};
export function createEmberMark(config={}){
 const r={...defaults,...config},s={mark:null,readyAt:0,chain:null};let castId=0,resolving=false;
 const alive=u=>u&&u.hp>0;
 function finish(now,h,reason){
  const chain=s.chain;if(!chain)return;
  s.mark=null;s.chain=null;s.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onEnd?.(chain,now,s.readyAt,reason);
 }
 function mark(now,t,h,from=null){
  const c=s.chain;c.visited.add(t.id);const m={target:t,start:now,end:now+r.duration,nextTick:now+r.tickInterval,transfer:c.transfers,castId:c.id};
  s.mark=m;h.onMark?.(m,now,from,c);
 }
 function cast(now,c,t,h={}){
  if(s.chain||now<s.readyAt||!alive(c)||!alive(t)||t.team===c.team||t.id==null)return false;
  s.chain={id:++castId,start:now,team:c.team,attack:c.attack,caster:c,visited:new Set(),transfers:0};
  mark(now,t,h);return true;
 }
 function expire(now,h){
  if(!s.mark)return;
  const m=s.mark;s.mark=null;h.onFade?.(m,now);finish(now,h,'expiration');
 }
 function onDeath(now,u,units,h={}){
  const m=s.mark,c=s.chain;if(resolving||!m||!c||u.id!==m.target.id||u.hp>0)return false;
  if(now>m.end+1e-8){expire(m.end,h);return false}
  // Detach before any host callbacks: a recursively delivered death event
  // cannot explode this mark twice. Other, unmarked deaths cannot transfer it.
  s.mark=null;resolving=true;
  try{
   const origin={x:u.x,y:u.y},distance=v=>Math.hypot(v.x-origin.x,v.y-origin.y);
   const nearby=units.filter(v=>alive(v)&&v.id!==u.id&&v.team!==c.team&&distance(v)<=r.burstRadius+1e-8).sort((a,b)=>distance(a)-distance(b)||String(a.id).localeCompare(String(b.id)));
   h.onBurst?.(origin,nearby,now,m,c);
   for(const v of nearby)if(alive(v)){h.damage?.(v,c.attack*r.burstMultiplier,{type:'ember-burst',source:c.caster,castId:c.id,time:now});h.onBurstHit?.(v,now,m)}
   const next=nearby.find(v=>alive(v)&&!c.visited.has(v.id));
   if(next&&c.transfers<r.maxTransfers){
    c.transfers++;h.onTransfer?.(origin,next,now,c);mark(now,next,h,origin);
   }else finish(now,h,'death');
  }finally{resolving=false}
  return true;
 }
 function step(now,units,h={}){
  // Host may call onDeath immediately on its normal death event. The fallback
  // below detects dead marked targets if such a notification is unavailable.
  if(s.mark&&!alive(s.mark.target)){
   onDeath(now,s.mark.target,units,h);return;
  }
  while(s.mark&&s.mark.nextTick<=Math.min(now,s.mark.end)+1e-8){
   const m=s.mark,c=s.chain,t=m.nextTick;m.nextTick+=r.tickInterval;
   h.damage?.(m.target,c.attack*r.damageMultiplier,{type:'ember-tick',source:c.caster,castId:c.id,time:t});
   h.onTick?.(m.target,t,m);
   // During the damage callback a host can already dispatch onDeath.
   if(s.mark===m&&!alive(m.target))onDeath(t,m.target,units,h);
  }
  if(s.mark&&now>=s.mark.end-1e-8)expire(s.mark.end,h);
 }
 return{rules:r,state:s,cast,step,onDeath};
}
