export const defaults={radius:1,predictionDistance:.6,setupDuration:.6,duration:5,damageMultiplier:.8,rootDuration:1.5,cooldown:13};
export function targetPoint(target,d=.6){
 const vx=Number(target.vx??target.movementDirection?.x??0),vy=Number(target.vy??target.movementDirection?.y??0),m=Math.hypot(vx,vy);
 return{x:target.x+(m>1e-8?vx/m*d:0),y:target.y+(m>1e-8?vy/m*d:0)};
}
export function inRadius(a,b,r){return Math.hypot(a.x-b.x,a.y-b.y)<=r+1e-9}
export function createSnareTrap(config={}){
 const r={...defaults,...config},state={trap:null,readyAt:0,roots:new Map()};let castId=0;
 const alive=u=>u&&u.hp>0;
 function end(tr,time,reason,h={}){
  if(state.trap!==tr)return;
  state.trap=null;state.readyAt=time+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onEnd?.(tr,time,reason,state.readyAt);
 }
 function cast(now,caster,target,h={}){
  if(!alive(caster)||!alive(target)||caster.team===target.team||state.trap||now<state.readyAt)return false;
  const raw=targetPoint(target,r.predictionDistance),p=h.clampPosition?.(raw)??raw;
  const tr={id:++castId,center:{x:p.x,y:p.y},team:caster.team,source:caster,attack:caster.attack,start:now,armedAt:now+r.setupDuration,end:now+r.setupDuration+r.duration,armed:false};
  state.trap=tr;h.onSetup?.(tr,now);return true;
 }
 function tick(now,units,h={}){
  for(const [id,v] of state.roots){if(now>=v.until||!alive(v.unit)){state.roots.delete(id);h.onRootEnd?.(v.unit,now)}}
  let tr=state.trap;if(!tr||now<tr.armedAt)return;
  if(!tr.armed){tr.armed=true;h.onArm?.(tr,tr.armedAt)}
  if(now>=tr.end){end(tr,tr.end,'expired',h);return}
  const targets=units.filter(u=>alive(u)&&u.team!==tr.team&&inRadius(tr.center,u,r.radius)).sort((a,b)=>Math.hypot(a.x-tr.center.x,a.y-tr.center.y)-Math.hypot(b.x-tr.center.x,b.y-tr.center.y)||String(a.id).localeCompare(String(b.id)));
  if(!targets.length)return;
  const damage=tr.attack*r.damageMultiplier;
  end(tr,now,'triggered',h);
  h.onTrigger?.({trap:tr,trigger:targets[0],targets,damage,time:now});
  for(const u of targets){
   if(!alive(u))continue;
   h.damage?.(u,damage,{type:'snare-trap',source:tr.source,castId:tr.id});
   if(alive(u)){state.roots.set(u.id,{unit:u,until:now+r.rootDuration});h.onRoot?.(u,now,now+r.rootDuration)}
  }
 }
 function modifiers(now,u){let v=state.roots.get(u.id),rooted=!!(alive(u)&&v&&now<v.until);return{rooted,moveSpeedMultiplier:rooted?0:1,canAct:true}}
 return{rules:r,state,cast,tick,modifiers};
}
