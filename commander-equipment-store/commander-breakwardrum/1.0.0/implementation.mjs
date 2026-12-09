export const commanderEquipment=Object.freeze({id:'commander-breakwardrum',name:'破阵鼓',version:'1.0.0',stats:Object.freeze({summonAttackBonus:.06}),rules:Object.freeze({cooldown:26,duration:3,moveSpeedBonus:.15,damageReduction:.20})});
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 if(typeof host?.listBattleUnits!=='function')throw new TypeError('listBattleUnits required');
 const r={...commanderEquipment.rules,...rules};if(!(r.cooldown>0&&r.duration>0&&r.moveSpeedBonus>=0&&r.damageReduction>=0&&r.damageReduction<1))throw new RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,casts=0,disposed=false;const active=new Map(),events=[];
 const eligible=u=>u&&u.team===team&&u.alive!==false&&u.hp>0&&u.inBattle!==false&&!u.banished&&!u.captured&&!u.waitingForSpace&&!['commander','tile','structure'].includes(u.kind);
 const emit=(type,data)=>events.push({type,ownerId,time:now,...data});
 function clear(){let live=new Set(host.listBattleUnits().filter(eligible).map(u=>u.id));for(let [id,end] of active)if(end<=now||!live.has(id))active.delete(id)}
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic time required');while(next<=t){now=next;clear();next+=r.cooldown;const units=[...new Map(host.listBattleUnits().filter(eligible).map(u=>[u.id,u])).values()].sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'));if(!units.length)continue;casts++;for(let u of units)active.set(u.id,now+r.duration);emit('warcry',{castId:ownerId+':breakwardrum:'+casts,unitIds:units.map(u=>u.id),end:now+r.duration,assetId:'breakwardrum-wave',soundId:'breakwardrum-sfx'});for(let u of units)emit('grant',{unitId:u.id,position:{x:u.x,y:u.y},end:now+r.duration,assetId:'breakwardrum-buff'})}now=t;clear()}
 function unitModifiers(unitId){if(disposed||!active.has(unitId)||active.get(unitId)<=now||!host.listBattleUnits().some(u=>u.id===unitId&&eligible(u)))return {};return{moveSpeedMultiplier:1+r.moveSpeedBonus,damageTakenMultiplier:1-r.damageReduction}}
 return{tick,modifiers:()=>disposed?{}:{summonAttackMultiplier:1.06},unitModifiers,snapshot:()=>({now,nextCastAt:next,casts,active:[...active.entries()].map(([unitId,end])=>({unitId,end}))}),drainEvents:()=>events.splice(0),dispose(){disposed=true;active.clear();events.length=0}};
}
