// Fictional game mechanic. Coordinates are world-grid units.
export const defaults={duration:5,radius:1.5,charges:6,returnMultiplier:.4,cooldown:16,returnSpeed:8};
export function entryPoint(a,b,c,r){
 const x=a.x-c.x,y=a.y-c.y,dx=b.x-a.x,dy=b.y-a.y,A=dx*dx+dy*dy,B=2*(x*dx+y*dy),C=x*x+y*y-r*r;
 if(C<-1e-9||A===0)return null;
 const D=B*B-4*A*C;if(D<0)return null;
 const t=(-B-Math.sqrt(D))/(2*A);
 return t>=0&&t<=1?{x:a.x+t*dx,y:a.y+t*dy,t}:null;
}
export function createStarMirror(rules={}){
 const r={...defaults,...rules},state={barrier:null,readyAt:0,reflections:[]};
 const live=u=>u&&u.hp>0;
 function end(now,c,h){if(!state.barrier)return;const old=state.barrier;state.barrier=null;state.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(old,now,c,state.readyAt)}
 function tick(now,c,h={}){if(state.barrier&&(!live(c)||now>=state.barrier.end))end(live(c)?state.barrier.end:now,c,h)}
 function cast(now,c,h={}){tick(now,c,h);if(!live(c)||state.barrier||now<state.readyAt)return false;state.barrier={start:now,end:now+r.duration,remaining:r.charges,consumed:new Set()};h.onStart?.(state.barrier,c,now);return true}
 function intercept(now,c,p,a,b,h={}){
  tick(now,c,h);const bar=state.barrier;if(!bar||!live(c)||!p||p.team===c.team||p.kind!=='projectile'||p.piercing||p.area||p.damageOverTime||p.cancelled||bar.consumed.has(p.id)||p.id==null)return null;
  const point=entryPoint(a,b,c,r.radius);if(!point)return null;
  bar.consumed.add(p.id);const mirrorIndex=r.charges-bar.remaining;bar.remaining--;const event={point,mirrorIndex,remaining:bar.remaining,projectile:p,time:now};h.cancelProjectile?.(p,event);h.onIntercept?.(event,c);
  if(live(p.source)&&p.source.team!==c.team){
   const reflection={id:'mirror:'+p.id,source:c,target:p.source,team:c.team,x:point.x,y:point.y,damage:c.attack*r.returnMultiplier,speed:r.returnSpeed,kind:'reflection',created:now};state.reflections.push(reflection);h.onReflect?.(reflection,event);
  }
  if(bar.remaining===0)end(now,c,h);return event;
 }
 function advance(now,dt,h={}){
  for(let i=state.reflections.length-1;i>=0;i--){
   const p=state.reflections[i],t=p.target;if(!live(t)||now-p.created>5){state.reflections.splice(i,1);continue}
   const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy);
   if(d<=p.speed*dt){state.reflections.splice(i,1);p.x=t.x;p.y=t.y;h.damage?.(t,p.damage,p);h.onHit?.(p,t,now)}else{p.x+=dx/d*p.speed*dt;p.y+=dy/d*p.speed*dt}
  }
 }
 return {rules:r,state,cast,tick,intercept,advance};
}
