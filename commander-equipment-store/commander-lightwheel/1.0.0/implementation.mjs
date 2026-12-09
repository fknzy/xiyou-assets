export const commanderEquipment=Object.freeze({id:'commander-lightwheel',name:'流光轮',version:'1.0.0',stats:Object.freeze({commanderMoveSpeedBonus:.06}),rules:Object.freeze({cooldown:15,duration:2.5,burstMoveSpeedBonus:.40})});
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 const r={...commanderEquipment.rules,...rules};if(!Number.isFinite(startTime)||!(r.cooldown>0&&r.duration>0&&r.duration<=r.cooldown&&r.burstMoveSpeedBonus>=0))throw RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,end=null,casts=0,disposed=false;const events=[];const base=1+commanderEquipment.stats.commanderMoveSpeedBonus;
 const activeAt=t=>!disposed&&t>=startTime+r.cooldown&&((t-startTime)%r.cooldown+r.cooldown)%r.cooldown<r.duration;
 function speedMultiplierAt(t){return disposed?1:base+(activeAt(t)?r.burstMoveSpeedBonus:0)}
 // Integrate exact time overlap, including a tick that crosses boost/expiry boundaries.
 function boostedSeconds(t){const elapsed=Math.max(0,t-startTime-r.cooldown);return Math.floor(elapsed/r.cooldown)*r.duration+Math.min(elapsed%r.cooldown,r.duration)}
 function distanceForInterval(from,to,baseSpeed){if(![from,to,baseSpeed].every(Number.isFinite)||to<from||baseSpeed<0)throw RangeError('invalid interval');if(disposed)return (to-from)*baseSpeed;return ((to-from)*base+r.burstMoveSpeedBonus*(boostedSeconds(to)-boostedSeconds(from)))*baseSpeed}
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw RangeError('monotonic time required');while(Math.min(end??Infinity,next)<=t){if(end!==null&&end<=next){now=end;end=null;events.push({type:'boost_end',ownerId,time:now,assetId:'lightwheel-fade'});}else{now=next;next+=r.cooldown;end=now+r.duration;casts++;events.push({type:'boost_start',ownerId,time:now,expiresAt:end,assetId:'lightwheel-boost',soundId:'lightwheel-boost-sfx'});}}now=t}
 return{tick,modifiers:()=>disposed?{}:{commanderMoveSpeedMultiplier:speedMultiplierAt(now)},commanderSpeedMultiplier:()=>speedMultiplierAt(now),speedMultiplierAt,distanceForInterval,snapshot:()=>({now,nextCastAt:next,boostUntil:end,active:activeAt(now),casts}),drainEvents:()=>events.splice(0),dispose(){disposed=true;end=null;events.length=0}};
}
