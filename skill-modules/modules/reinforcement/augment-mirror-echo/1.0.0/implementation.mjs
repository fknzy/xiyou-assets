// Independent fictional game reference mechanism. Clock in seconds.
export const defaults={duration:6,echoDelay:.35,echoMultiplier:.45,maxEchoes:3,cooldown:14};
export function createMirrorEcho(config={}){
 const r={...defaults,...config},state={active:null,readyAt:0};let id=0;
 const alive=u=>u&&u.hp>0;
 function finish(now,h,reason){
  const a=state.active;if(!a)return;
  state.active=null;state.readyAt=now+r.cooldown*Math.max(0,h.cooldownMultiplier?.()??1);
  h.onEnd?.(a,now,state.readyAt,reason)
 }
 function cast(now,c,h={}){
  if(state.active||now<state.readyAt||!alive(c))return false;
  state.active={id:++id,caster:c,start:now,end:now+r.duration,scheduled:0,settled:0,seen:new Set(),queue:[]};h.onStart?.(state.active,now);return true
 }
 function onBasicAttack(now,c,target,event,h={}){
  const a=state.active;
  if(!a||c!==a.caster||!alive(c)||!target||target.team===c.team||now<a.start||now>=a.end||a.scheduled>=r.maxEchoes||event?.kind!=='basic'||!event.successful||event.attackId==null||a.seen.has(event.attackId))return false;
  a.seen.add(event.attackId);let crit=!!event.critical,critMultiplier=crit?Math.max(0,event.criticalMultiplier??1):1,attack=event.attackSnapshot??c.attack;
  const q={attackId:event.attackId,target,scheduledAt:now,due:now+r.echoDelay,damage:attack*r.echoMultiplier*critMultiplier,critical:crit,criticalMultiplier:critMultiplier};
  a.queue.push(q);a.queue.sort((x,y)=>x.due-y.due);a.scheduled++;h.onQueue?.(q,a,now);return true;
 }
 function step(now,h={}){
  const a=state.active;if(!a)return;
  while(a.queue.length&&a.queue[0].due<=now+1e-8){
   const q=a.queue.shift();a.settled++;
   if(alive(q.target)&&q.target.team!==a.caster.team){
    h.onStrike?.(q,a,q.due);h.damage?.(q.target,q.damage,{type:'mirror-echo',source:a.caster,castId:a.id,attackId:q.attackId,critical:q.critical,criticalMultiplier:q.criticalMultiplier,triggerBasicAttack:false,time:q.due})
   } else h.onMiss?.(q,a,q.due);
   if(a.settled>=r.maxEchoes){finish(q.due,h,'charges');return}
   if(q.due>=a.end&&!a.queue.length){finish(q.due,h,'duration');return}
  }
  if(now>=a.end&&!a.queue.length)finish(a.end,h,'duration');
 }
 return{rules:r,state,cast,onBasicAttack,step};
}
