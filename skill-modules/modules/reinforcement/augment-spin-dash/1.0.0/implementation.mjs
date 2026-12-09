/** 旋影破阵：独立参考机制，坐标以世界格为单位。宿主负责实际伤害/碰撞/控制状态。 */
export const defaultRules={castRange:5,dashDuration:.65,pathRadius:.58,landingRadius:1.2,landingGap:.65,pathDamageMultiplier:.6,landingDamageMultiplier:.9,buffDuration:2,damageReduction:.25,cooldown:14};
const eps=1e-7,alive=u=>u.hp>0&&!u.banished,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pt=u=>({x:u.x,y:u.y}),finite=Number.isFinite;
const enemy=(u,source)=>alive(u)&&u.team!==source.team;
export function segmentDistance(u,a,b){let dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,p=l?Math.max(0,Math.min(1,((u.x-a.x)*dx+(u.y-a.y)*dy)/l)):0;return Math.hypot(u.x-a.x-p*dx,u.y-a.y-p*dy)}
export function selectDash(caster,units,config=defaultRules,host={}){
 let valid=units.filter(u=>enemy(u,caster)&&dist(u,caster)<=config.castRange+eps).sort((a,b)=>(b.range??0)-(a.range??0)||(b.attack??0)-(a.attack??0)||dist(b,caster)-dist(a,caster)||String(a.id).localeCompare(String(b.id)));
 const free=host.canOccupy??((p,c)=>units.every(u=>u.id===c.id||!alive(u)||dist(u,p)>=(u.bodyRadius??.25)+(c.bodyRadius??.25)));
 for(const target of valid){
  let angle=Math.atan2(target.y-caster.y,target.x-caster.x);
  for(let i=0;i<12;i++){
   let a=angle+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/6;
   let p={x:target.x+Math.cos(a)*config.landingGap,y:target.y+Math.sin(a)*config.landingGap};
   if((host.inBounds?.(p)??true)&&free(p,caster))return {target,destination:p,origin:pt(caster)};
  }
 }
 return null;
}
export function createSpinDash(config=defaultRules){
 const r={...defaultRules,...config};if(![r.castRange,r.dashDuration,r.pathRadius,r.landingRadius,r.landingGap,r.cooldown,r.buffDuration].every(x=>finite(x)&&x>0))throw Error('Invalid rules');
 const state={rules:r,readyAt:0,dash:null,buffUntil:0,buffCasterId:null,lastTime:-Infinity};
 function clock(now){if(!finite(now)||now+eps<state.lastTime)throw Error('Clock must be monotonic');state.lastTime=now}
 function cast(now,caster,units,host={}){
  clock(now);if(state.dash||now+eps<state.readyAt||!alive(caster))return null;
  let chosen=selectDash(caster,units,r,host);if(!chosen)return null;
  let d={...chosen,targetId:chosen.target.id,casterId:caster.id,team:caster.team,attack:caster.attack,start:now,end:now+r.dashDuration,previous:pt(caster),hitIds:new Set(),progress:0};
  delete d.target;state.dash=d;host.onStart?.(d);return d;
 }
 function finish(now,caster,d,units,host,completed){
  state.dash=null;const factor=host.cooldownMultiplier?.(d.casterId,now)??1;if(!finite(factor)||factor<0)throw Error('Invalid cooldown multiplier');
  state.readyAt=now+r.cooldown*factor;
  if(!completed){host.onAbort?.(d,now,state.readyAt);return;}
  let p=pt(caster),damage=host.damage??((u,v)=>{u.hp=Math.max(0,u.hp-v)});
  let targets=units.filter(u=>enemy(u,caster)&&dist(u,p)<=r.landingRadius+eps);
  host.onLand?.(d,now,p,targets);
  for(const u of targets){damage(u,d.attack*r.landingDamageMultiplier,d,'landing',now);host.onHit?.(u,'landing',d.attack*r.landingDamageMultiplier,now);}
  state.buffUntil=now+r.buffDuration;state.buffCasterId=caster.id;host.onBuff?.(caster,state.buffUntil,r.damageReduction);
 }
 function update(now,units,host={}){
  clock(now);let d=state.dash;if(!d)return;let caster=units.find(u=>u.id===d.casterId);
  if(!caster||!alive(caster)){finish(now,caster,d,units,host,false);return}
  let t=Math.min(now,d.end),p=Math.max(0,Math.min(1,(t-d.start)/r.dashDuration));
  const dest={x:d.origin.x+(d.destination.x-d.origin.x)*p,y:d.origin.y+(d.destination.y-d.origin.y)*p};
  let move=host.moveForced??((u,v)=>{u.x=v.x;u.y=v.y});
  move(caster,dest,d,t);
  let next=pt(caster);const damage=host.damage??((u,v)=>{u.hp=Math.max(0,u.hp-v)});
  if(p>d.progress+eps){
   for(const u of units)if(enemy(u,caster)&&!d.hitIds.has(u.id)&&segmentDistance(u,d.previous,next)<=r.pathRadius+eps){
    d.hitIds.add(u.id);damage(u,d.attack*r.pathDamageMultiplier,d,'path',t);host.onHit?.(u,'path',d.attack*r.pathDamageMultiplier,t);
   }
   d.previous=next;d.progress=p;host.onStep?.(d,t,next);
  }
  if(now+eps>=d.end)finish(d.end,caster,d,units,host,true);
 }
 // Hook into host's incoming damage resolution, not an armor bonus or shield.
 function damageMultiplier(unit,now){return unit.id===state.buffCasterId&&now<state.buffUntil-eps?1-r.damageReduction:1}
 return {state,cast,update,damageMultiplier};
}

