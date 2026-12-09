/** 时砂逆流：独立参考机制，宿主提供英雄判定、合法落点、真实治疗和技能冷却倍率。坐标以世界格为单位。 */
export const defaultRules={range:4,healthThreshold:.65,delay:3,restoreFraction:.60,restoreMaxHpCap:.25,searchRadius:1.5,cooldown:18};
const EPS=1e-7,finite=Number.isFinite,alive=u=>u?.hp>0&&!u.banished,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),point=u=>({x:u.x,y:u.y});
const hero=u=>!!u.hero&&!u.summoned&&!u.summon&&u.kind!=='召唤物';
export function selectRewindTarget(caster,units,r=defaultRules,{isHero=hero}={}){
 // Only real allied heroes, including the caster if they qualify. Normal pieces/summons never qualify.
 return units.filter(u=>alive(u)&&u.team===caster.team&&isHero(u)&&u.maxHp>0&&u.hp/u.maxHp<r.healthThreshold-EPS&&dist(u,caster)<=r.range+EPS)
 .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||dist(a,caster)-dist(b,caster)||String(a.id).localeCompare(String(b.id)))[0]??null;
}
export function chooseLegalRewind(snapshot,target,units,r=defaultRules,host={}){
 const pass=p=>(host.inBounds?.(p)??true)&&(host.canOccupy?.(p,target,units)??units.every(u=>u.id===target.id||!alive(u)||dist(u,p)>=(u.bodyRadius??.25)+(target.bodyRadius??.25)-EPS));
 if(pass(snapshot))return point(snapshot);
 if(host.nearestLegalPosition){const candidate=host.nearestLegalPosition(snapshot,target,r.searchRadius);if(candidate&&dist(candidate,snapshot)<=r.searchRadius+EPS&&pass(candidate))return point(candidate);}
 // Deterministic expanding samples, nearest available sampled point; host can supply precise solver.
 for(let rad=.05;rad<=r.searchRadius+EPS;rad+=.05){
  const count=Math.max(12,Math.ceil(2*Math.PI*rad/.09));let best=null;
  for(let i=0;i<count;i++){let a=i*2*Math.PI/count,p={x:snapshot.x+Math.cos(a)*rad,y:snapshot.y+Math.sin(a)*rad};if(pass(p)&&(!best||dist(p,target)<dist(best,target)))best=p;}
  if(best)return best;
 }
 return null;
}
export function createRewind(config=defaultRules){
 const r={...defaultRules,...config};if(![r.range,r.delay,r.searchRadius,r.cooldown].every(x=>finite(x)&&x>0)||![r.healthThreshold,r.restoreFraction,r.restoreMaxHpCap].every(x=>finite(x)&&x>=0&&x<=1))throw Error('Invalid rules');
 const state={rules:r,mark:null,readyAt:0,lastTime:-Infinity};
 function clock(t){if(!finite(t)||t+EPS<state.lastTime)throw Error('Clock must be monotonic');state.lastTime=t}
 function cast(now,caster,units,host={}){
  clock(now);if(state.mark||now+EPS<state.readyAt||!alive(caster))return null;
  const target=selectRewindTarget(caster,units,r,host);if(!target)return null;
  const mark={casterId:caster.id,targetId:target.id,team:caster.team,start:now,end:now+r.delay,snapshot:{x:target.x,y:target.y,hp:target.hp,maxHp:target.maxHp},samples:[{t:now,x:target.x,y:target.y}]};
  state.mark=mark;host.onMark?.(mark,target);return mark;
 }
 function finish(mark,t,host){
  const factor=host.cooldownMultiplier?.(mark.casterId,t)??1;if(!finite(factor)||factor<0)throw Error('Invalid cooldown multiplier');state.mark=null;state.readyAt=t+r.cooldown*factor;
 }
 function update(now,units,host={}){
  clock(now);const mark=state.mark;if(!mark)return;const target=units.find(u=>u.id===mark.targetId);
  if(!alive(target)||!(host.isHero??hero)(target)||target.team!==mark.team){finish(mark,now,host);host.onCancel?.(mark,now,state.readyAt);return}
  const sample={t:Math.min(now,mark.end),x:target.x,y:target.y};if(sample.t>mark.samples.at(-1).t+EPS)mark.samples.push(sample);
  if(now+EPS<mark.end)return;
  // Net lost HP, not total incoming damage: healing received during the window is not counted twice.
  const loss=Math.max(0,mark.snapshot.hp-target.hp),amount=Math.min(loss*r.restoreFraction,target.maxHp*r.restoreMaxHpCap,target.maxHp-target.hp);
  const previous=point(target),destination=chooseLegalRewind(mark.snapshot,target,units,r,host);
  if(destination){const relocate=host.relocate??((u,p)=>Object.assign(u,p));relocate(target,destination,mark)}
  let before=target.hp;if(amount>0){const heal=host.heal??((u,n)=>{u.hp=Math.min(u.maxHp,u.hp+n)});heal(target,amount,mark)}
  const restored=Math.max(0,target.hp-before);finish(mark,mark.end,host);
  host.onRewind?.({mark,targetId:target.id,from:previous,to:point(target),destination:destination!==null,netLoss:loss,heal:restored,requestedHeal:amount,time:mark.end,readyAt:state.readyAt});
 }
 return {state,cast,update};
}

