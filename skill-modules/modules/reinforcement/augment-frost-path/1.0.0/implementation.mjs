export const defaults={length:4,width:1.2,duration:5,growDuration:.4,slow:.4,tickInterval:.5,damageMultiplier:.1,freezeExposure:1.5,freezeDuration:1,cooldown:12};
export function inPath(p,origin,angle,length,width){
 const x=p.x-origin.x,y=p.y-origin.y,along=x*Math.cos(angle)+y*Math.sin(angle),cross=-x*Math.sin(angle)+y*Math.cos(angle);
 return along>=-1e-8&&along<=length+1e-8&&Math.abs(cross)<=width/2+1e-8;
}
export function createFrostPath(config={}){
 const r={...defaults,...config},s={path:null,readyAt:0,freezes:new Map()};let castId=0;
 const living=u=>u&&u.hp>0;
 function cast(now,c,target,h={}){
  if(s.path||now<s.readyAt||!living(c)||!living(target)||c.team===target.team)return false;
  const angle=Math.atan2(target.y-c.y,target.x-c.x);
  s.path={id:++castId,origin:{x:c.x,y:c.y},angle,start:now,end:now+r.duration,team:c.team,atk:c.attack,exposure:new Map()};
  h.onStart?.(s.path,c);return true;
 }
 function lengthAt(now){return s.path?r.length*Math.max(0,Math.min(1,(now-s.path.start)/r.growDuration)):0}
 function isInside(now,u){const p=s.path;return !!p&&now<=p.end&&living(u)&&u.team!==p.team&&inPath(u,p.origin,p.angle,lengthAt(now),r.width)}
 function modifiers(now,u){const f=s.freezes.get(u.id);if(f&&now<f.until&&living(u))return{moveSpeedMultiplier:0,frozen:true,canAct:false};return{moveSpeedMultiplier:isInside(now,u)?1-r.slow:1,frozen:false,canAct:true}}
 function step(now,dt,units,h={}){
  for(const [id,f] of s.freezes){if(now>=f.until||!living(f.unit)){s.freezes.delete(id);h.onThaw?.(f.unit,now)}}
  const p=s.path;if(!p)return;
  const elapsed=Math.max(0,Math.min(dt,p.end-(now-dt)));
  for(const u of units){
   if(!isInside(Math.min(now,p.end),u)||elapsed<=0)continue;
   let e=p.exposure.get(u.id);if(!e){e={sum:0,ticks:0,frozen:false};p.exposure.set(u.id,e)}
   e.sum+=elapsed;
   while(e.sum+1e-8>=(e.ticks+1)*r.tickInterval&&living(u)){e.ticks++;h.damage?.(u,p.atk*r.damageMultiplier,{type:'frost-path',castId:p.id});h.onTick?.(u,now,e)}
   if(!e.frozen&&e.sum+1e-8>=r.freezeExposure&&living(u)){e.frozen=true;const until=now+r.freezeDuration;s.freezes.set(u.id,{until,unit:u});h.onFreeze?.(u,now,until)}
  }
  if(now+1e-8>=p.end){s.path=null;s.readyAt=p.end+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);h.onEnd?.(p,p.end,s.readyAt)}
 }
 return{rules:r,state:s,cast,step,modifiers,lengthAt,isInside};
}
