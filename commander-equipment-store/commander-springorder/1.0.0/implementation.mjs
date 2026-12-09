export const commanderEquipment=Object.freeze({id:'commander-springorder',version:'1.0.0',name:'春风令',stats:Object.freeze({summonMaxHpBonus:.08}),rules:Object.freeze({cooldown:18,healMaxHpRatio:.08})});
const eligible=(u,team)=>u&&u.team===team&&u.alive!==false&&u.hp>0&&u.hp<u.maxHp&&u.inBattle!==false&&!u.banished&&!u.waitingForSpace&&!u.captured&&!['commander','tile','structure'].includes(u.kind)&&Number.isFinite(u.maxHp)&&u.maxHp>0;
export function createCommanderRuntime({host,ownerId,team,startTime=0,rules=commanderEquipment.rules}){
 if(typeof host?.listBattleUnits!=='function'||typeof host?.healUnit!=='function')throw new TypeError('listBattleUnits/healUnit required');
 const r={...commanderEquipment.rules,...rules};if(!Number.isFinite(startTime)||!(r.cooldown>0&&r.healMaxHpRatio>0))throw new RangeError('invalid rules');
 let now=startTime,next=startTime+r.cooldown,casts=0,totalHealing=0,disposed=false;const events=[];
 function tick(t){if(disposed)return;if(!Number.isFinite(t)||t<now)throw new RangeError('monotonic time required');
 while(next<=t+1e-8){now=next;next+=r.cooldown;let affected=[],seen=new Set(),castId=ownerId+':springorder:'+String(now);
  for(const u of [...host.listBattleUnits()].filter(u=>eligible(u,team)).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'))){if(seen.has(u.id))continue;seen.add(u.id);
   const amount=Math.min(u.maxHp-u.hp,u.maxHp*r.healMaxHpRatio);const result=host.healUnit({unitId:u.id,amount,sourceId:ownerId,castId,time:now});const effective=Math.max(0,Math.min(amount,Number(typeof result==='object'?result?.effectiveHealing:result)||0));if(effective>0){affected.push({unitId:u.id,amount:effective,x:u.x,y:u.y});totalHealing+=effective;events.push({type:'heal',ownerId,time:now,castId,unitId:u.id,amount:effective,x:u.x,y:u.y,assetId:'springorder-bloom'})}}
  if(affected.length){casts++;events.push({type:'spring',ownerId,time:now,castId,affected,assetId:'springorder-wave',soundId:'springorder-sfx'})}
 }now=t}
 return {tick,modifiers:()=>disposed?{}:{summonMaxHpMultiplier:1.08},snapshot:()=>({now,nextCastAt:next,casts,totalHealing}),drainEvents:()=>events.splice(0),dispose(){disposed=true;events.length=0}};
}
