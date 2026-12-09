export const defaults={count:4,radius:1.35,duration:4,revolutions:2,hitRadius:.35,damageMultiplier:.3,cooldown:12};
const TAU=Math.PI*2;
export function bladePosition(center,elapsed,index,r=defaults){
 const a=TAU*r.revolutions*elapsed/r.duration+TAU*index/r.count;
 return{x:center.x+r.radius*Math.cos(a),y:center.y+r.radius*Math.sin(a),angle:a+Math.PI/2};
}
export function segmentDistance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
 const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)):0;
 return{distance:Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy),fraction:t};
}
const point=u=>({x:u.x,y:u.y}),lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function createOrbitBlades(config={}){
 const r={...defaults,...config},state={orbit:null,readyAt:0};let castId=0;
 const live=u=>u&&u.hp>0;
 function finish(time,caster,h={},reason='expired'){
  const o=state.orbit;if(!o)return;
  state.orbit=null;state.readyAt=time+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onEnd?.(o,time,reason,caster,state.readyAt);
 }
 function hit(o,i,u,time,p,h){
  if(!live(u)||u.team===o.team||o.bladeHits[i].has(u.id))return;
  o.bladeHits[i].add(u.id);const damage=o.attack*r.damageMultiplier;
  h.damage?.(u,damage,{type:'orbit-blades',castId:o.id,bladeIndex:i,source:o.source});
  h.onHit?.({orbitId:o.id,index:i,target:u,time,point:p,damage,hits:o.bladeHits.reduce((n,s)=>n+Number(s.has(u.id)),0)});
 }
 function cast(now,caster,units=[],h={}){
  if(state.orbit||now<state.readyAt||!live(caster))return false;
  const o={id:++castId,start:now,end:now+r.duration,lastTime:now,center:point(caster),team:caster.team,source:caster,attack:caster.attack,bladeHits:Array.from({length:r.count},()=>new Set()),previous:new Map(units.map(u=>[u.id,point(u)])),blades:[]};
  o.blades=Array.from({length:r.count},(_,i)=>bladePosition(o.center,0,i,r));state.orbit=o;h.onStart?.(o,caster,now);
  for(let i=0;i<r.count;i++)for(const u of units)if(Math.hypot(u.x-o.blades[i].x,u.y-o.blades[i].y)<=r.hitRadius+1e-8)hit(o,i,u,now,o.blades[i],h);
  return true;
 }
 function step(now,caster,units=[],h={}){
  const o=state.orbit;if(!o)return;
  if(!live(caster)){finish(now,caster,h,'death');return}
  if(now<o.lastTime)return;
  const elapsed=now-o.lastTime,endTime=Math.min(now,o.end),dt=endTime-o.lastTime;
  const rawCenter=point(caster),endFraction=elapsed?dt/elapsed:1,finalCenter=lerp(o.center,rawCenter,endFraction);
  // Each subdivision sweeps the exact chord in relative target coordinates. At max angle .03 rad
  // the circle chord differs from the arc by <.00016 grid at default radius, with no tunnelling.
  const steps=Math.max(1,Math.ceil(TAU*Math.abs(r.revolutions)*dt/r.duration/.03),Math.ceil(Math.hypot(finalCenter.x-o.center.x,finalCenter.y-o.center.y)/.08));
  const candidates=units.filter(u=>live(u)&&u.team!==o.team);
  for(let j=0;j<steps;j++){
   const f0=j/steps,f1=(j+1)/steps,t0=o.lastTime+dt*f0,t1=o.lastTime+dt*f1,c0=lerp(o.center,finalCenter,f0),c1=lerp(o.center,finalCenter,f1);
   for(let i=0;i<r.count;i++){
    const p0=bladePosition(c0,t0-o.start,i,r),p1=bladePosition(c1,t1-o.start,i,r);
    for(const u of candidates){
     if(!live(u)||o.bladeHits[i].has(u.id))continue;
     const prev=o.previous.get(u.id)??point(u),last=lerp(prev,point(u),endFraction),u0=lerp(prev,last,f0),u1=lerp(prev,last,f1);
     const a={x:p0.x-u0.x,y:p0.y-u0.y},b={x:p1.x-u1.x,y:p1.y-u1.y};const test=segmentDistance({x:0,y:0},a,b);
     if(test.distance<=r.hitRadius+1e-9)hit(o,i,u,t0+(t1-t0)*test.fraction,lerp(p0,p1,test.fraction),h);
    }
   }
  }
  o.lastTime=endTime;o.center=finalCenter;o.previous=new Map(units.map(u=>[u.id,point(u)]));o.blades=Array.from({length:r.count},(_,i)=>bladePosition(finalCenter,endTime-o.start,i,r));
  if(now>=o.end)finish(o.end,caster,h);
 }
 return{rules:r,state,cast,step};
}
