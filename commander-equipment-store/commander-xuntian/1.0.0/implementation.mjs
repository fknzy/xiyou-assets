export const commanderEquipment=Object.freeze({id:'commander-xuntian',version:'1.0.0',name:'巡天靴',stats:Object.freeze({commanderMoveSpeedBonus:.08}),rules:Object.freeze({duration:3,extraSpeedBonus:.25})});
export function createCommanderRuntime({host={},ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 const r={...commanderEquipment.rules,...rules};if(!Number.isFinite(startTime)||!(r.duration>0)||!(r.extraSpeedBonus>=0))throw new RangeError('invalid rules');
 let now=startTime,until=startTime,cycles=0,disposed=false;const seen=new Set(),events=[];
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic time required');if(now<until&&t>=until)events.push({type:'speed_end',ownerId,time:until,assetId:'xuntian-end'});now=t}
 function onCycleCompleted(e){if(disposed||!e||e.ownerId!==ownerId||e.team!==team||e.source!=='board'||e.copy!==false||e.successful!==true||e.cycleId==null||seen.has(e.cycleId)||!Number.isFinite(e.time)||e.time<now)return false;
 seen.add(e.cycleId);tick(e.time);until=now+r.duration;cycles++;events.push({type:'speed_start',ownerId,cycleId:e.cycleId,time:now,until,assetId:'xuntian-start',soundId:'xuntian-start-sfx'});return true}
 function commanderSpeedMultiplier(){return disposed?1:(1+commanderEquipment.stats.commanderMoveSpeedBonus)*(now<until?1+r.extraSpeedBonus:1)}
 return{tick,onCycleCompleted,commanderSpeedMultiplier,modifiers:()=>disposed?{}:{commanderMoveSpeedMultiplier:commanderSpeedMultiplier()},snapshot:()=>({now,until,cycles,active:!disposed&&now<until,remaining:Math.max(0,until-now)}),drainEvents:()=>events.splice(0),dispose(){disposed=true;events.length=0;seen.clear();until=now}}
}
