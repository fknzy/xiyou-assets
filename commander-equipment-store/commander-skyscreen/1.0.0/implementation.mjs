export const commanderEquipment=Object.freeze({id:'commander-skyscreen',name:'天幕伞',version:'1.0.0',stats:Object.freeze({summonMaxHpBonus:.06}),rules:Object.freeze({cooldown:25,duration:4,shieldMaxHpRatio:.10})});
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 if(typeof host?.listBattleUnits!=='function'||typeof host?.addShield!=='function')throw TypeError('listBattleUnits/addShield required');
 const r={...commanderEquipment.rules,...rules};if(!Number.isFinite(startTime)||!(r.cooldown>0&&r.duration>0&&r.duration<=r.cooldown&&r.shieldMaxHpRatio>0))throw RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,casts=0,disposed=false;const events=[];
 const eligible=u=>u&&u.team===team&&u.id!=null&&u.alive!==false&&u.hp>0&&Number.isFinite(u.maxHp)&&u.maxHp>0&&u.inBattle!==false&&!u.waitingForSpace&&!u.captured&&!u.banished&&!['commander','tile','structure','building'].includes(u.kind);
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw RangeError('monotonic time required');while(next<=t){now=next;next+=r.cooldown;const castId=ownerId+':skyscreen:'+ ++casts,seen=new Set(),affected=[];
 for(const u of [...host.listBattleUnits(now)].filter(eligible).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'))){if(seen.has(u.id))continue;seen.add(u.id);let amount=u.maxHp*r.shieldMaxHpRatio;
 const q={unitId:u.id,amount,duration:r.duration,startAt:now,expiresAt:now+r.duration,sourceId:ownerId,castId,shieldId:ownerId+':skyscreen:'+u.id,stackMode:'replace'};if(host.addShield(q)!==false){affected.push({id:u.id,amount,x:u.x,y:u.y});events.push({type:'shield_apply',ownerId,time:now,castId,unitId:u.id,amount,expiresAt:q.expiresAt,assetId:'skyscreen-shield'})}}
 events.push({type:'canopy',ownerId,time:now,castId,affected,assetId:'skyscreen-canopy',soundId:'skyscreen-canopy-sfx'});}
 now=t}
 return{tick,modifiers:()=>disposed?{}:{summonMaxHpMultiplier:1.06},snapshot:()=>({now,nextCastAt:next,casts}),drainEvents:()=>events.splice(0),dispose(){disposed=true;events.length=0}};
}
