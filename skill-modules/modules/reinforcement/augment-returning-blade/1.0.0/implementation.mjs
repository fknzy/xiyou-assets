/** 赤羽回锋独立参考机制。世界格坐标，宿主提供伤害结算、当前目标、地图边界、固定步进及冷却倍率。 */
export const defaultRules={outboundDistance:5,outboundSpeed:8,returnSpeed:12,hitRadius:.45,outboundDamageMultiplier:.7,returnDamageMultiplier:.9,cooldown:12,returnMaxDuration:4};
const EPS=1e-7,alive=u=>u?.hp>0&&!u.banished,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pt=p=>({x:p.x,y:p.y}),finite=Number.isFinite;
const enemy=(u,team)=>alive(u)&&u.team!==team;
export function segmentDistance(u,a,b){let dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,p=l?Math.max(0,Math.min(1,((u.x-a.x)*dx+(u.y-a.y)*dy)/l)):0;return Math.hypot(u.x-a.x-p*dx,u.y-a.y-p*dy)}
export function selectBladeTarget(caster,units,targetId=null){return units.find(u=>u.id===targetId&&enemy(u,caster.team)&&dist(u,caster)>EPS)??units.filter(u=>enemy(u,caster.team)&&dist(u,caster)>EPS).sort((a,b)=>dist(caster,a)-dist(caster,b)||String(a.id).localeCompare(String(b.id)))[0]??null}
export function createReturningBlade(config=defaultRules){
 const r={...defaultRules,...config};if(![r.outboundDistance,r.outboundSpeed,r.returnSpeed,r.hitRadius,r.cooldown,r.returnMaxDuration].every(x=>finite(x)&&x>0))throw Error('Invalid rules');
 const state={rules:r,blade:null,readyAt:0,lastTime:-Infinity};
 function clock(t){if(!finite(t)||t+EPS<state.lastTime)throw Error('Clock must be monotonic');state.lastTime=t}
 function cast(now,caster,units,targetId,host={}){
  clock(now);if(state.blade||now+EPS<state.readyAt||!alive(caster))return null;
  const target=selectBladeTarget(caster,units,targetId);if(!target)return null;
  const d=dist(caster,target),origin=pt(caster),direction={x:(target.x-caster.x)/d,y:(target.y-caster.y)/d};
  let end={x:origin.x+direction.x*r.outboundDistance,y:origin.y+direction.y*r.outboundDistance};
  if(host.clampEndpoint)end=host.clampEndpoint(origin,end);
  if(!end||dist(origin,end)<EPS)return null;
  const b={casterId:caster.id,team:caster.team,attack:caster.attack,targetId:target.id,origin,end,pos:origin,phase:'outbound',time:now,startedAt:now,turnAt:null,hitIds:{outbound:new Set(),return:new Set()},angle:Math.atan2(end.y-origin.y,end.x-origin.x)};
  state.blade=b;host.onLaunch?.(b);return b;
 }
 function finish(b,t,host,recovered){
  const factor=host.cooldownMultiplier?.(b.casterId,t)??1;if(!finite(factor)||factor<0)throw Error('Invalid cooldown multiplier');
  state.blade=null;state.readyAt=t+r.cooldown*factor;
  if(recovered)host.onCatch?.(b,t,state.readyAt);else host.onDissipate?.(b,t,state.readyAt);
 }
 function sweep(b,a,z,units,host,t){
  const damage=host.damage??((u,n)=>{u.hp=Math.max(0,u.hp-n)}),ids=b.hitIds[b.phase],mult=b.phase==='outbound'?r.outboundDamageMultiplier:r.returnDamageMultiplier;
  for(const u of units)if(enemy(u,b.team)&&!ids.has(u.id)&&segmentDistance(u,a,z)<=r.hitRadius+EPS){ids.add(u.id);damage(u,b.attack*mult,b,b.phase,t);host.onHit?.(u,b.phase,b.attack*mult,t)}
 }
 function update(now,units,host={}){
  clock(now);let b=state.blade;if(!b)return;let caster=units.find(u=>u.id===b.casterId);
  if(!alive(caster)){finish(b,now,host,false);return}
  // Process residual dt on turnaround within the same host tick.
  let dt=Math.max(0,now-b.time),cursor=b.time;let guard=0;
  while(dt>EPS&&state.blade&&guard++<4){
   const target=b.phase==='outbound'?b.end:pt(caster),d=dist(b.pos,target),speed=b.phase==='outbound'?r.outboundSpeed:r.returnSpeed;
   if(b.phase==='return'&&cursor-b.turnAt>=r.returnMaxDuration-EPS){finish(b,cursor,host,false);break}
   const tTo=d/speed;let step=Math.min(dt,tTo,b.phase==='return'?Math.max(0,b.turnAt+r.returnMaxDuration-cursor):Infinity),next=d<EPS?pt(target):{x:b.pos.x+(target.x-b.pos.x)*(step*speed/d),y:b.pos.y+(target.y-b.pos.y)*(step*speed/d)};
   if(d>EPS)b.angle=Math.atan2(target.y-b.pos.y,target.x-b.pos.x);
   cursor+=step;dt-=step;sweep(b,b.pos,next,units,host,cursor);b.pos=next;b.time=cursor;host.onStep?.(b,cursor,pt(next));
   if(d<=EPS||step>=tTo-EPS){
    if(b.phase==='outbound'){b.phase='return';b.turnAt=cursor;host.onTurn?.(b,cursor);continue}
    finish(b,cursor,host,true);break;
   }
   if(b.phase==='return'&&cursor-b.turnAt>=r.returnMaxDuration-EPS){finish(b,cursor,host,false);break}
   if(step<=EPS)break;
  }
 }
 return {state,cast,update};
}

