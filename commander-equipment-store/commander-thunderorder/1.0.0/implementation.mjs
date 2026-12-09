export const commanderEquipment=Object.freeze({id:"commander-thunderorder",version:'1.0.0',name:"惊雷令",stats:Object.freeze({"summonAttackBonus": 0.08}),rules:Object.freeze({"cooldown": 22, "duration": 4, "target": "allyBattleUnits", "multiplier": 1.3, "dispelable": false, "damage": 0})});
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 if(typeof host?.listBattleUnits!=='function')throw new TypeError('listBattleUnits required');
 const r={...commanderEquipment.rules,...rules};if(!Number.isFinite(startTime)||!(r.cooldown>0&&r.duration>0&&r.duration<=r.cooldown&&r.multiplier>0))throw new RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,casts=0,disposed=false;const statuses=new Map(),events=[];
 const eligible=u=>u&&u.team===team&&u.alive!==false&&u.hp>0&&u.inBattle!==false&&!['commander','tile','structure'].includes(u.kind);
 const emit=(type,details)=>events.push({type,ownerId,time:now,...details});
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic time required');
 while(next<=t){now=next;next+=r.cooldown;statuses.clear();const affected=[];const castId=ownerId+':thunderorder:'+ ++casts;
 for(const u of host.listBattleUnits().filter(eligible).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'))){if(statuses.has(u.id))continue;const status={id:castId+':'+u.id,unitId:u.id,end:now+r.duration,dispelable:false};statuses.set(u.id,status);affected.push(status);emit('apply',{castId,unitId:u.id,statusId:status.id,x:u.x,y:u.y,end:status.end,assetId:'thunderorder-mark'})}
 emit('cast',{castId,affected,assetId:'thunderorder-wave',soundId:'thunderorder-cast-sfx'})}
 now=t;for(const [id,s] of statuses)if(s.end<=now||!host.listBattleUnits().some(u=>u.id===id&&eligible(u)))statuses.delete(id);}
 function unitModifiers(unitId){return !disposed&&statuses.has(unitId)?{attackSpeedMultiplier:r.multiplier}:{}}
 function removeDebuff(unitId,statusId){const s=statuses.get(unitId);if(!s||!s.dispelable||s.id!==statusId)return false;statuses.delete(unitId);emit('dispel',{unitId,statusId});return true}
 return {tick,modifiers:()=>disposed?{}:{summonAttackMultiplier:1.08},unitModifiers,removeDebuff,dispel:removeDebuff,snapshot:()=>({now,nextCastAt:next,casts,affected:[...statuses.values()]}),drainEvents:()=>events.splice(0),dispose(){disposed=true;statuses.clear();events.length=0}};
}